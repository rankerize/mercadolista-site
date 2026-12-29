// El Súper (Bucaramanga): tienda en línea sobre Parze + Typesense (elsuper.com.co).
// Lee la configuración pública de Typesense que la tienda entrega a cada visitante
// (`/api/csrf_token` -> `/api/typesense_config`, en caché por 6 h) y consulta la colección.
// Publica códigos EAN en el campo `sku`.
import type { Offer } from '../types';
import { cleanEan, parseCop } from '../normalize';

export interface ElSuperStoreConfig {
  id: string;
  name: string;
  kind: string;
  site: string;
  collection: string;
}

export const ELSUPER_STORE: ElSuperStoreConfig & {
  type: 'elsuper';
  cities: readonly string[];
} = {
  type: 'elsuper',
  id: 'elsuper',
  name: 'El Súper',
  kind: 'supermercado',
  site: 'https://elsuper.com.co',
  collection: 'elsuper',
  cities: ['bucaramanga'],
};

interface TypesenseConfig {
  apiKey: string;
  baseUrl: string;
}

const CONFIG_TTL = 6 * 60 * 60 * 1000;
const configCache = new Map<string, { timestamp: number; config: TypesenseConfig }>();
const USER_AGENT = 'MercadoLista/1.0 (+https://mercadolista.com)';
const MEASURE_RE = /\d\s*(kg|grs|gr|g|litros|litro|lts|lt|l|ml|cc|unidades|und)\b/i;
const MULTIPACK_STAR_RE = /(\d{1,2})\s*\*\s*(\d)/g;
const SIXPACK_RE = /\bsix\s*pack(?:\s*x)?\s+(?!\d+\s*[x×])(\d)/gi;
const CC_RE = /(\d)\s*cc\b/gi;

export function clearElSuperConfigCache(): void {
  configCache.clear();
}

/**
 * Normaliza expresiones de multipack y volumen usadas en El Súper para que `saleMeasure`
 * y `unitPrice` calculen bien el precio por kg/L:
 * - «6*1000ml» -> «6x1000ml»
 * - «Sixpack 1300ml» / «Six Pack 1100ml» / «Sixpack X 1.000ml» -> «6x1300ml»
 * - «1.000cc» -> «1.000 ml»
 */
export function nombreElSuper(title: string, dimensions?: string | null): string {
  let name = title
    .replace(MULTIPACK_STAR_RE, '$1x$2')
    .replace(SIXPACK_RE, '6x$1')
    .replace(CC_RE, '$1 ml')
    .replace(/\s+/g, ' ')
    .trim();

  const dim = String(dimensions || '').trim();
  if (name && dim && !MEASURE_RE.test(name) && MEASURE_RE.test(dim)) {
    const cleanDim = dim
      .replace(MULTIPACK_STAR_RE, '$1x$2')
      .replace(SIXPACK_RE, '6x$1')
      .replace(CC_RE, '$1 ml')
      .replace(/\s+/g, ' ')
      .trim();
    name = `${name} ${cleanDim}`;
  }

  return name;
}

export function parseTypesenseConfig(payload: unknown): TypesenseConfig {
  const server = (payload as any)?.server;
  const apiKey = typeof server?.apiKey === 'string' ? server.apiKey.trim() : '';
  const node = Array.isArray(server?.nodes) ? server.nodes[0] : null;
  const host = typeof node?.host === 'string' ? node.host.trim() : '';
  const protocol = typeof node?.protocol === 'string' && node.protocol.trim() ? node.protocol.trim() : 'https';
  const rawPort = node?.port != null ? String(node.port).trim() : '';

  if (!apiKey || !host) {
    throw new Error('El buscador de El Súper no publicó su configuración de Typesense');
  }

  const isDefaultPort =
    !rawPort ||
    (protocol === 'https' && rawPort === '443') ||
    (protocol === 'http' && rawPort === '80');
  const baseUrl = `${protocol}://${host}${isDefaultPort ? '' : `:${rawPort}`}`;
  return { apiKey, baseUrl };
}

function extractCookies(headers: Headers): string {
  const list =
    typeof (headers as any).getSetCookie === 'function'
      ? ((headers as any).getSetCookie() as string[])
      : [headers.get('set-cookie')].filter((v): v is string => Boolean(v));
  return list
    .map((c) => c.split(';')[0]?.trim())
    .filter(Boolean)
    .join('; ');
}

async function getTypesenseConfig(site: string): Promise<TypesenseConfig> {
  const key = site.replace(/\/$/, '');
  const cached = configCache.get(key);
  const now = Date.now();
  if (cached && now - cached.timestamp < CONFIG_TTL) {
    return cached.config;
  }

  const csrfRes = await fetch(`${key}/api/csrf_token`, {
    headers: { Accept: 'application/json', 'User-Agent': USER_AGENT },
    signal: AbortSignal.timeout(8000),
  });
  if (!csrfRes.ok) {
    throw new Error(`HTTP ${csrfRes.status} al obtener CSRF`);
  }

  const cookie = extractCookies(csrfRes.headers);
  const csrfData = (await csrfRes.json()) as { csrf_token?: string };
  const csrfToken = String(csrfData?.csrf_token || '').trim();
  if (!csrfToken) {
    throw new Error('El Súper no entregó token CSRF');
  }

  const configHeaders: Record<string, string> = {
    Accept: 'application/json',
    'Content-Type': 'application/json',
    'X-CSRF-Token': csrfToken,
    'User-Agent': USER_AGENT,
  };
  if (cookie) configHeaders.Cookie = cookie;

  const cfgRes = await fetch(`${key}/api/typesense_config`, {
    headers: configHeaders,
    signal: AbortSignal.timeout(8000),
  });
  if (!cfgRes.ok) {
    throw new Error(`HTTP ${cfgRes.status} al leer configuración Typesense`);
  }

  const config = parseTypesenseConfig(await cfgRes.json());
  configCache.set(key, { timestamp: now, config });
  return config;
}

function cleanBrand(raw: unknown): string | null {
  const brand = String(raw || '').trim();
  if (!brand || brand.toLowerCase() === 'otras marcas') return null;
  return brand;
}

function cleanImage(doc: any): string | null {
  const candidate = String(doc?.image || doc?.thumb || '').trim();
  return candidate.startsWith('http') ? candidate : null;
}

export function parseElSuper(payload: unknown, store: ElSuperStoreConfig, limit = 8): Offer[] {
  const hits = (payload as any)?.hits;
  if (!Array.isArray(hits)) return [];

  const site = store.site.replace(/\/$/, '');
  const offers: Offer[] = [];

  for (const hit of hits) {
    const doc = hit?.document;
    if (!doc || typeof doc !== 'object') continue;
    if (doc.hidden_price === true) continue;
    const stock = Number(doc.stock);
    if (!(stock > 0)) continue;

    const rawTitle = String(doc.title || doc.short_title || '').trim();
    const slug = String(doc.slug || '').trim();
    const price = parseCop(String(doc.freeze_price || ''));
    if (!rawTitle || !slug || !(price && price > 0)) continue;

    const rawBefore = doc.freeze_ofert ? parseCop(String(doc.freeze_ofert)) : null;
    const listPrice = rawBefore && rawBefore > price ? rawBefore : null;
    const category = String(doc.category || '').trim();

    offers.push({
      store_id: store.id,
      store_name: store.name,
      name: nombreElSuper(rawTitle, doc.dimensions),
      brand: cleanBrand(doc.brand),
      price,
      list_price: listPrice,
      url: `${site}/es/productos/${encodeURIComponent(slug)}`,
      image: cleanImage(doc),
      ean: cleanEan(doc.sku, 8),
      categories: category ? [category] : [],
      payment_label: null,
      payment_price: null,
      savings: listPrice ? listPrice - price : null,
    });

    if (offers.length >= limit) break;
  }

  return offers;
}

async function queryTypesense(
  config: TypesenseConfig,
  store: ElSuperStoreConfig,
  query: string,
  limit: number,
): Promise<Response> {
  const params = new URLSearchParams({
    q: query,
    query_by: 'title,text,words,sku',
    query_by_weights: '4,2,1,4',
    enable_typos_for_numerical_tokens: 'false',
    enable_typos_for_alpha_numerical_tokens: 'false',
    filter_by: 'stock:>0&&hidden_price:false',
    per_page: String(Math.min(Math.max(limit * 2, limit), 50)),
    exclude_fields: 'text,words,short_description',
  });

  const url = `${config.baseUrl}/collections/${encodeURIComponent(store.collection)}/documents/search?${params}`;
  return fetch(url, {
    headers: {
      Accept: 'application/json',
      'X-TYPESENSE-API-KEY': config.apiKey,
      'User-Agent': USER_AGENT,
    },
    signal: AbortSignal.timeout(12000),
  });
}

export async function searchElSuper(
  store: ElSuperStoreConfig,
  query: string,
  limit = 8,
): Promise<Offer[]> {
  let config = await getTypesenseConfig(store.site);
  let res = await queryTypesense(config, store, query, limit);

  // Si la llave pública rotó mientras estaba en caché, refresca una vez.
  if (res.status === 401 || res.status === 403) {
    configCache.delete(store.site.replace(/\/$/, ''));
    config = await getTypesenseConfig(store.site);
    res = await queryTypesense(config, store, query, limit);
  }

  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }

  return parseElSuper(await res.json(), store, limit);
}
