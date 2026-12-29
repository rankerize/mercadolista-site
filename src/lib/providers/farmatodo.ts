// Farmatodo Colombia: droguería, cuidado personal, bebé y conveniencia.
// Su buscador usa Algolia público (`products-colombia`) con precios por ciudad (`fullPriceByCity`)
// y códigos de barras EAN (`barcode`).
import type { City, Offer } from '../types';
import { cleanEan } from '../normalize';

export interface FarmatodoStoreConfig {
  id: string;
  name: string;
  kind: string;
  site: string;
  app_id: string;
  api_key: string;
  index: string;
}

/** Código de ciudad que usa Farmatodo en `fullPriceByCity` / `offerPriceByCity`. */
export const FARMATODO_CITIES: Readonly<Record<string, string>> = {
  bogota: 'BOG',
  medellin: 'MED',
  cali: 'ALI',
  barranquilla: 'BAR',
  cartagena: 'CTG',
  bucaramanga: 'BUC',
  pereira: 'PER',
  manizales: 'NIZ',
  cucuta: 'CUT',
  ibague: 'IBA',
  'santa-marta': 'SMR',
  villavicencio: 'VVC',
};

const USER_AGENT = 'MercadoLista/1.0 (+https://mercadolista.com)';

const ATTRIBUTES_TO_RETRIEVE = [
  'id',
  'objectID',
  'mediaDescription',
  'largeDescription',
  'marca',
  'barcode',
  'barcodeList',
  'fullPrice',
  'fullPriceByCity',
  'offerPrice',
  'offerPriceByCity',
  'outofstore',
  'stores_with_stock',
  'rms_class',
  'url',
  'urlCanonical',
  'mediaImageUrl',
  'listUrlImages',
  'departments',
  'categorie',
  'subCategory',
];

function cityAmount(list: unknown, cityCode: string, field: 'fullPrice' | 'offerPrice'): number {
  if (!Array.isArray(list)) return 0;
  for (const entry of list) {
    if (typeof entry !== 'object' || !entry) continue;
    if (String((entry as any).cityCode || '').toUpperCase() !== cityCode) continue;
    const val = Number((entry as any)[field]);
    if (Number.isFinite(val) && val > 0) return val;
  }
  return 0;
}

function productUrl(site: string, hit: Record<string, any>): string | null {
  const base = site.replace(/\/$/, '');
  const raw = String(hit.url || hit.urlCanonical || '').trim();
  if (raw) {
    if (raw.startsWith('http://') || raw.startsWith('https://')) return raw;
    const clean = raw.replace(/^\/+/, '');
    if (clean.startsWith('producto/')) return `${base}/${clean}`;
    return `${base}/producto/${clean}`;
  }
  const id = String(hit.id || hit.objectID || '').trim();
  return id ? `${base}/producto/${encodeURIComponent(id)}` : null;
}

function extractEan(hit: Record<string, any>): string | null {
  const direct = cleanEan(hit.barcode);
  if (direct) return direct;
  if (!Array.isArray(hit.barcodeList)) return null;

  const itemId = String(hit.id || hit.objectID || '').trim();
  let fallback: string | null = null;
  for (const raw of hit.barcodeList) {
    const str = String(raw ?? '').trim();
    if (!str || str === itemId) continue;
    const longEan = cleanEan(str, 12);
    if (longEan) return longEan;
    if (!fallback) fallback = cleanEan(str, 8);
  }
  return fallback;
}

function extractCategories(hit: Record<string, any>): string[] {
  const raw: unknown[] = [];
  if (Array.isArray(hit.departments)) raw.push(...hit.departments);
  else if (typeof hit.departments === 'string') raw.push(hit.departments);
  if (typeof hit.categorie === 'string') raw.push(hit.categorie);
  if (typeof hit.subCategory === 'string') raw.push(hit.subCategory);

  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    const text = String(item || '').trim();
    if (!text) continue;
    const key = text.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(text);
  }
  return out;
}

function extractImage(hit: Record<string, any>): string | null {
  if (typeof hit.mediaImageUrl === 'string' && hit.mediaImageUrl.trim()) {
    return hit.mediaImageUrl.trim();
  }
  if (Array.isArray(hit.listUrlImages)) {
    for (const img of hit.listUrlImages) {
      if (typeof img === 'string' && img.trim()) return img.trim();
    }
  }
  return null;
}

export function parseFarmatodo(
  payload: unknown,
  store: FarmatodoStoreConfig,
  cityCode = 'BOG',
  limit = 8
): Offer[] {
  if (typeof payload !== 'object' || !payload) return [];
  const hits = (payload as any).hits;
  if (!Array.isArray(hits)) return [];

  const code = cityCode.trim().toUpperCase() || 'BOG';
  const offers: Offer[] = [];

  for (const hit of hits) {
    if (typeof hit !== 'object' || !hit) continue;

    // Sin existencias o muestra promocional: no se puede comprar.
    if (hit.outofstore === true) continue;
    if (Array.isArray(hit.stores_with_stock) && hit.stores_with_stock.length === 0) continue;
    if (String(hit.rms_class || '').trim().toUpperCase() === 'SAMPLING') continue;

    const name = String(hit.mediaDescription || hit.largeDescription || '').replace(/\s+/g, ' ').trim();
    if (!name) continue;

    const url = productUrl(store.site, hit);
    if (!url) continue;

    const fullPrice = cityAmount(hit.fullPriceByCity, code, 'fullPrice') || Number(hit.fullPrice) || 0;
    const offerPrice = cityAmount(hit.offerPriceByCity, code, 'offerPrice') || Number(hit.offerPrice) || 0;

    let price: number;
    let listPrice: number | null;
    if (offerPrice > 0 && (fullPrice <= 0 || offerPrice < fullPrice)) {
      price = offerPrice;
      listPrice = fullPrice > offerPrice ? fullPrice : null;
    } else {
      price = fullPrice;
      listPrice = null;
    }

    if (!Number.isFinite(price) || price <= 0) continue;

    // En Farmatodo, `marca` es la marca comercial; `brand` suele traer el registro INVIMA.
    const brand = typeof hit.marca === 'string' && hit.marca.trim() ? hit.marca.trim() : null;

    offers.push({
      store_id: store.id,
      store_name: store.name,
      name,
      brand,
      price,
      list_price: listPrice,
      url,
      image: extractImage(hit),
      ean: extractEan(hit),
      categories: extractCategories(hit),
      payment_label: null,
      payment_price: null,
      savings: listPrice && listPrice > price ? Number((listPrice - price).toFixed(2)) : null,
    });

    if (offers.length >= limit) break;
  }

  return offers;
}

export async function searchFarmatodo(
  store: FarmatodoStoreConfig,
  query: string,
  city?: City,
  limit = 8
): Promise<Offer[]> {
  const cityCode = (city && FARMATODO_CITIES[city.id]) || 'BOG';
  const url = `https://${store.app_id.toLowerCase()}-dsn.algolia.net/1/indexes/${encodeURIComponent(store.index)}/query`;

  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'X-Algolia-Application-Id': store.app_id,
      'X-Algolia-API-Key': store.api_key,
      'Content-Type': 'application/json',
      Accept: 'application/json',
      'User-Agent': USER_AGENT,
    },
    body: JSON.stringify({
      query,
      hitsPerPage: Math.min(Math.max(limit * 2, limit), 40),
      filters: 'outofstore:false AND NOT rms_class:SAMPLING',
      attributesToHighlight: [],
      attributesToRetrieve: ATTRIBUTES_TO_RETRIEVE,
    }),
    signal: AbortSignal.timeout(12000),
  });

  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }

  return parseFarmatodo(await res.json(), store, cityCode, limit);
}
