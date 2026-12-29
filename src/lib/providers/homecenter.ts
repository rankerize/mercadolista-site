// Homecenter / Sodimac Colombia: hogar, construcción, muebles y electrodomésticos.
// Consulta la API JSON pública de búsqueda (`/s/search/v1/soco/`). No publica código de barras (EAN).
import type { City, Offer } from '../types';
import { cleanEan, parseCop, stripAccents } from '../normalize';

export interface HomecenterStoreConfig {
  id: string;
  name: string;
  kind: string;
  site: string;
  /** Grupo de precios por defecto (`10` corresponde a Bogotá / tarifa base). */
  price_group?: string;
  /** Opcional: grupo de precios por ciudad (`cities.ts`). */
  price_groups?: Readonly<Record<string, string>>;
}

const DEFAULT_PRICE_GROUP = '10';
const TIMEOUT_MS = 12_000;
const USER_AGENT =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

function slugifyProduct(name: string): string {
  return stripAccents(name)
    .toLowerCase()
    .replace(/(\d)[,.](\d)/g, '$1$2')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function priceAmount(entry: Record<string, any>): number | null {
  const raw = entry.priceWithoutFormatting;
  if (raw !== undefined && raw !== null && raw !== '') {
    const n = Number(raw);
    if (Number.isFinite(n) && n > 0) return n;
  }
  if (entry.price !== undefined && entry.price !== null) {
    return parseCop(String(entry.price));
  }
  return null;
}

interface ParsedPrices {
  price: number;
  listPrice: number | null;
  cmrPrice: number | null;
}

function parsePrices(prices: unknown): ParsedPrices | null {
  if (!Array.isArray(prices) || prices.length === 0) return null;

  let offerPrice: number | null = null;
  let normalPrice: number | null = null;
  let cmrPrice: number | null = null;

  for (const entry of prices) {
    if (typeof entry !== 'object' || !entry) continue;
    const item = entry as Record<string, any>;
    const amount = priceAmount(item);
    if (amount === null) continue;

    const kind = String(item.type || '').trim().toUpperCase();
    if (kind === 'CMR') {
      if (cmrPrice === null || amount < cmrPrice) cmrPrice = amount;
      continue;
    }
    if (kind === 'NORMAL') {
      if (normalPrice === null || amount > normalPrice) normalPrice = amount;
      continue;
    }
    // INTERNET, EVENT, PROMOTION u otro precio vigente para cualquier medio de pago.
    if (offerPrice === null || amount < offerPrice) {
      offerPrice = amount;
    }
  }

  // Sin precio público (ej. solo precio exclusivo con tarjeta), se descarta.
  const price = offerPrice ?? normalPrice;
  if (price === null) return null;

  const listPrice = normalPrice !== null && normalPrice > price ? normalPrice : null;
  const validCmr = cmrPrice !== null && cmrPrice < price ? cmrPrice : null;

  return { price, listPrice, cmrPrice: validCmr };
}

function isUnavailable(product: Record<string, any>): boolean {
  if (product.isAvailable === false || product.available === false || product.outOfStock === true) {
    return true;
  }
  const avail = String(product.availability ?? '').trim().toLowerCase();
  return avail === 'out_of_stock' || avail === 'out of stock' || avail === 'outofstock';
}

function productUrl(site: string, product: Record<string, any>, name: string): string {
  const base = site.replace(/\/$/, '');
  const rawUrl = typeof product.url === 'string' ? product.url.trim() : '';
  if (rawUrl) {
    if (rawUrl.startsWith('http://') || rawUrl.startsWith('https://')) return rawUrl;
    if (rawUrl.startsWith('/')) return `${base}${rawUrl}`;
  }

  const productId = String(product.productId || product.skuId || '').trim();
  const skuId = String(product.skuId || productId).trim();
  if (!productId) return base;

  const slug = slugifyProduct(name);
  if (!slug) return `${base}/homecenter-co/product/${encodeURIComponent(productId)}`;
  return `${base}/homecenter-co/product/${encodeURIComponent(productId)}/${slug}/${encodeURIComponent(skuId)}/`;
}

function productImage(product: Record<string, any>, mediaBase?: string): string | null {
  if (Array.isArray(product.mediaUrls)) {
    const first = product.mediaUrls.find((u) => typeof u === 'string' && u.trim().length > 0);
    if (first) return first.trim();
  }
  const mediaId = product.media && typeof product.media === 'object' ? String(product.media.id || '').trim() : '';
  if (mediaBase && mediaId) {
    return `${mediaBase}${mediaId}`;
  }
  return null;
}

export function parseHomecenter(payload: unknown, store: HomecenterStoreConfig, limit = 8): Offer[] {
  if (typeof payload !== 'object' || !payload) return [];
  const root = payload as Record<string, any>;
  const data = root.data && typeof root.data === 'object' ? root.data : root;
  const results = data.results;
  if (!Array.isArray(results)) return [];

  const mediaBase = typeof data.endPoints?.media?.url === 'string' ? data.endPoints.media.url : undefined;
  const categoryName = typeof root.categoryData?.name === 'string' ? root.categoryData.name.trim() : '';
  const categories = categoryName ? [categoryName] : [];

  const offers: Offer[] = [];
  for (const raw of results) {
    if (typeof raw !== 'object' || !raw) continue;
    const product = raw as Record<string, any>;
    if (isUnavailable(product)) continue;

    const name = String(product.displayName || '').trim();
    if (!name) continue;

    const priced = parsePrices(product.prices);
    if (!priced) continue;

    const brand = product.brand ? String(product.brand).trim() || null : null;
    const ean = cleanEan(product.ean ?? product.gtin);

    offers.push({
      store_id: store.id,
      store_name: store.name,
      name,
      brand,
      price: priced.price,
      list_price: priced.listPrice,
      url: productUrl(store.site, product, name),
      image: productImage(product, mediaBase),
      ean,
      categories,
      payment_label: priced.cmrPrice ? 'Tarjeta CMR' : null,
      payment_price: priced.cmrPrice,
      savings: priced.listPrice ? priced.listPrice - priced.price : null,
    });

    if (offers.length >= limit) break;
  }

  return offers;
}

async function fetchJson(url: string): Promise<any> {
  const res = await fetch(url, {
    headers: {
      Accept: 'application/json',
      'User-Agent': USER_AGENT,
    },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });

  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }

  return res.json();
}

function redirectEndpoint(site: string, redirectUrl: string, priceGroup: string): string | null {
  const base = site.replace(/\/$/, '');
  const catMatch = /\/category\/(cat[^/?#]+)/i.exec(redirectUrl);
  if (catMatch) {
    const params = new URLSearchParams({
      categoryId: catMatch[1],
      priceGroup,
      currentpage: '1',
    });
    return `${base}/s/search/v1/soco/category/products?${params}`;
  }

  const colMatch = /\/collections?\/([^/?#]+)/i.exec(redirectUrl);
  if (colMatch) {
    const params = new URLSearchParams({
      collectionId: colMatch[1],
      priceGroup,
      currentpage: '1',
    });
    return `${base}/s/search/v1/soco/collections/products?${params}`;
  }

  return null;
}

export async function searchHomecenter(
  store: HomecenterStoreConfig,
  query: string,
  limit = 8,
  city?: City
): Promise<Offer[]> {
  const base = store.site.replace(/\/$/, '');
  const priceGroup = (city && store.price_groups?.[city.id]) || store.price_group || DEFAULT_PRICE_GROUP;
  const params = new URLSearchParams({
    q: query,
    priceGroup,
    currentpage: '1',
  });

  let payload = await fetchJson(`${base}/s/search/v1/soco/?${params}`);

  // Búsquedas amplias (ej. «taladro», «cemento», «nevera») devuelven una redirección de categoría.
  const redirectUrl = typeof payload?.data?.redirectUrl === 'string' ? payload.data.redirectUrl : '';
  if (redirectUrl && !Array.isArray(payload?.data?.results)) {
    const followUrl = redirectEndpoint(base, redirectUrl, priceGroup);
    if (!followUrl) return [];
    payload = await fetchJson(followUrl);
  }

  return parseHomecenter(payload, store, limit);
}
