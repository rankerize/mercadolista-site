// Cruz Verde Colombia: droguería y cuidado personal sobre Salesforce Commerce Cloud + API Kong.
// El buscador público requiere sesión anónima (`POST /customer-service/login`) que entrega cookie
// `connect.sid` válida ~1 hora, y filtra existencias por zona (`COCV_zonaXX`). No publica EAN.
import type { City, Offer } from '../types';
import { cleanEan } from '../normalize';

export interface CruzverdeStoreConfig {
  id: string;
  name: string;
  kind: string;
  site: string;
  api_root: string;
  /** Inventario (`COCV_zonaXX`) por ciudad de `cities.ts`. */
  inventories?: Readonly<Record<string, string>>;
}

export const INVENTORIES_CRUZVERDE: Readonly<Record<string, string>> = {
  bogota: 'COCV_zona64',
  medellin: 'COCV_zona120',
  cali: 'COCV_zona14',
  barranquilla: 'COCV_zona70',
  cartagena: 'COCV_zona90',
  bucaramanga: 'COCV_zona80',
  pereira: 'COCV_zona99',
  manizales: 'COCV_zona98',
  cucuta: 'COCV_zona101',
  ibague: 'COCV_zona95',
  'santa-marta': 'COCV_zona102',
  villavicencio: 'COCV_zona103',
};

const DEFAULT_INVENTORY = INVENTORIES_CRUZVERDE.bogota;
const TIMEOUT_MS = 12000;
const SESSION_TTL_MS = 45 * 60 * 1000;
const USER_AGENT = 'MercadoLista/1.0 (+https://mercadolista.com)';

interface SessionEntry {
  cookie: string;
  expiresAt: number;
}

const sessionCache = new Map<string, SessionEntry>();
const pendingLogins = new Map<string, Promise<string>>();

/** Limpia la sesión anónima cacheada (útil en pruebas unitarias). */
export function resetCruzverdeSession(): void {
  sessionCache.clear();
  pendingLogins.clear();
}

function slugFallback(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/&/g, 'and')
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9-]/g, '')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function extractSessionCookie(headers: Headers): string | null {
  const rawList: string[] =
    typeof headers.getSetCookie === 'function' ? headers.getSetCookie() : [];
  if (rawList.length === 0) {
    const single = headers.get('set-cookie');
    if (single) rawList.push(single);
  }
  const pairs: string[] = [];
  for (const header of rawList) {
    const pair = header.split(';')[0]?.trim();
    if (pair && pair.includes('=')) {
      pairs.push(pair);
    }
  }
  const sid = pairs.find((p) => p.startsWith('connect.sid='));
  if (sid) return sid;
  return pairs.length > 0 ? pairs.join('; ') : null;
}

function remainingTimeout(deadline: number): number {
  const left = deadline - Date.now();
  if (left <= 0) {
    throw new Error('Timeout en Cruz Verde');
  }
  return left;
}

async function fetchGuestCookie(store: CruzverdeStoreConfig, deadline: number): Promise<string> {
  const apiRoot = store.api_root.replace(/\/$/, '');
  const site = store.site.replace(/\/$/, '');

  const cached = sessionCache.get(apiRoot);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.cookie;
  }

  const inflight = pendingLogins.get(apiRoot);
  if (inflight) return inflight;

  const task = (async () => {
    const res = await fetch(`${apiRoot}/customer-service/login`, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        Origin: site,
        Referer: `${site}/`,
        'User-Agent': USER_AGENT,
      },
      body: '{}',
      signal: AbortSignal.timeout(remainingTimeout(deadline)),
    });

    if (!res.ok) {
      throw new Error(`Sesión Cruz Verde HTTP ${res.status}`);
    }

    const cookie = extractSessionCookie(res.headers);
    if (!cookie) {
      throw new Error('Cruz Verde no entregó cookie de sesión');
    }

    sessionCache.set(apiRoot, { cookie, expiresAt: Date.now() + SESSION_TTL_MS });
    return cookie;
  })().finally(() => {
    pendingLogins.delete(apiRoot);
  });

  pendingLogins.set(apiRoot, task);
  return task;
}

function parsePrices(rawPrices: unknown): {
  price: number;
  listPrice: number | null;
  clubPrice: number | null;
} | null {
  if (!rawPrices || typeof rawPrices !== 'object') return null;
  const prices = rawPrices as Record<string, unknown>;

  const listRaw = Number(prices['price-list-col'] ?? 0);
  const saleRaw = Number(prices['price-sale-col'] ?? 0);
  const clubRaw = Number(prices['price-club-col'] ?? 0);

  const publicCandidates = [saleRaw, listRaw].filter((n) => Number.isFinite(n) && n > 0);
  if (publicCandidates.length === 0) return null;

  const price = Math.min(...publicCandidates);
  const listPrice = Number.isFinite(listRaw) && listRaw > price ? listRaw : null;
  const clubPrice = Number.isFinite(clubRaw) && clubRaw > 0 && clubRaw < price ? clubRaw : null;

  return { price, listPrice, clubPrice };
}

export function parseCruzverde(payload: unknown, store: CruzverdeStoreConfig, limit = 8): Offer[] {
  const hits = (payload as any)?.hits;
  if (!Array.isArray(hits)) return [];

  const site = store.site.replace(/\/$/, '');
  const offers: Offer[] = [];

  for (const hit of hits) {
    if (!hit || typeof hit !== 'object') continue;
    const name = String(hit.productName || '').trim();
    const productId = String(hit.productId || '').trim();
    if (!name || !productId) continue;

    // Sin inventario en la zona o sin modalidad de entrega, no se puede comprar.
    const stock = Number(hit.stock ?? 0);
    if (!(stock > 0)) continue;
    if (hit.homeDelivery === false && hit.storePickup === false) continue;

    const priced = parsePrices(hit.prices);
    if (!priced) continue;
    const { price, listPrice, clubPrice } = priced;

    const rawSlug = String(hit.pageURL || '').trim().replace(/^\/+|\/+$/g, '');
    const slug = rawSlug || slugFallback(name) || 'producto';
    const url = `${site}/${encodeURIComponent(slug)}/${encodeURIComponent(productId)}.html`;

    const img = hit.image && typeof hit.image === 'object' ? hit.image : null;
    const image =
      (typeof img?.disBaseLink === 'string' && img.disBaseLink.trim()) ||
      (typeof img?.link === 'string' && img.link.trim()) ||
      null;

    const brand = hit.brand ? String(hit.brand).trim() || null : null;
    const ean = cleanEan(hit.ean ?? hit.gtin ?? hit.upc);
    const categories = Array.isArray(hit.categories)
      ? hit.categories.map(String).filter(Boolean)
      : [];

    offers.push({
      store_id: store.id,
      store_name: store.name,
      name,
      brand,
      price,
      list_price: listPrice,
      url,
      image,
      ean,
      categories,
      payment_label: clubPrice ? 'Club Cruz Verde' : null,
      payment_price: clubPrice,
      savings: listPrice ? listPrice - price : null,
    });

    if (offers.length >= limit) break;
  }

  return offers;
}

export function inventoryForCity(store: CruzverdeStoreConfig, city?: City): string {
  const map = store.inventories ?? INVENTORIES_CRUZVERDE;
  return (city && map[city.id]) || DEFAULT_INVENTORY;
}

async function fetchSearch(
  store: CruzverdeStoreConfig,
  searchUrl: string,
  cookie: string,
  deadline: number
): Promise<Response> {
  const site = store.site.replace(/\/$/, '');
  return fetch(searchUrl, {
    headers: {
      Accept: 'application/json',
      Cookie: cookie,
      Origin: site,
      Referer: `${site}/`,
      'User-Agent': USER_AGENT,
    },
    signal: AbortSignal.timeout(remainingTimeout(deadline)),
  });
}

export async function searchCruzverde(
  store: CruzverdeStoreConfig,
  query: string,
  city?: City,
  limit = 8
): Promise<Offer[]> {
  // Responde error 400 a las consultas de más de 50 letras: se corta en una palabra completa.
  const entera = query.trim();
  const cleanQuery = entera.length > 50 ? entera.slice(0, 51).replace(/\s+\S*$/, '').slice(0, 50) : entera;
  if (!cleanQuery) return [];

  const deadline = Date.now() + TIMEOUT_MS;
  const apiRoot = store.api_root.replace(/\/$/, '');
  const inventoryId = inventoryForCity(store, city);
  const fetchLimit = Math.min(Math.max(limit * 2, limit), 48);

  const params = new URLSearchParams({
    limit: String(fetchLimit),
    offset: '0',
    sort: '',
    q: cleanQuery,
    inventoryId,
    inventoryZone: inventoryId,
  });

  const searchUrl = `${apiRoot}/product-service/products/search?${params}`;
  let cookie = await fetchGuestCookie(store, deadline);
  let res = await fetchSearch(store, searchUrl, cookie, deadline);

  if (res.status === 401) {
    sessionCache.delete(apiRoot);
    cookie = await fetchGuestCookie(store, deadline);
    res = await fetchSearch(store, searchUrl, cookie, deadline);
  }

  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }

  return parseCruzverde(await res.json(), store, limit);
}
