// La Vaquita (Medellín): tienda en línea sobre Magento 2 (vaquitaexpress.com.co).
// Consulta su endpoint público GraphQL (`/graphql`) y obtiene marca desde `aggregations`
// y código EAN desde el SKU cuando trae prefijo numérico GTIN (ej. `7707295760000UN`).
import type { Offer } from '../types';
import { cleanEan } from '../normalize';

export interface LaVaquitaStoreConfig {
  id: string;
  name: string;
  kind: string;
  site: string;
  graphql_url?: string;
}

export const LAVAQUITA_STORE: LaVaquitaStoreConfig & {
  type: 'lavaquita';
  cities: readonly string[];
} = {
  type: 'lavaquita',
  id: 'lavaquita',
  name: 'La Vaquita',
  kind: 'supermercado',
  site: 'https://vaquitaexpress.com.co',
  cities: ['medellin'],
};

const USER_AGENT = 'MercadoLista/1.0 (+https://mercadolista.com)';
const SKU_EAN_RE = /^\s*(\d{8,14})[A-Za-z]{0,4}\s*$/;

const SEARCH_QUERY = `
query SearchProducts($search: String!, $pageSize: Int!) {
  products(search: $search, pageSize: $pageSize) {
    items {
      sku
      name
      url_key
      url_suffix
      stock_status
      manufacturer
      image { url }
      price_range {
        minimum_price {
          regular_price { value }
          final_price { value }
        }
      }
      categories { name }
    }
    aggregations {
      attribute_code
      options { label value }
    }
  }
}
`;

export function extractLaVaquitaEan(sku: unknown): string | null {
  if (typeof sku !== 'string') return null;
  const match = SKU_EAN_RE.exec(sku);
  return match ? cleanEan(match[1], 8) : null;
}

function productUrl(site: string, urlKey?: unknown, urlSuffix?: unknown): string | null {
  const key = String(urlKey || '').trim().replace(/^\/+/, '');
  if (!key) return null;
  const suffix = typeof urlSuffix === 'string' ? urlSuffix : '.html';
  return `${site.replace(/\/$/, '')}/${key}${suffix}`;
}

function cleanImage(raw?: unknown): string | null {
  const url = String(raw || '').trim();
  if (!url || !url.startsWith('http') || url.includes('/placeholder/')) {
    return null;
  }
  return url;
}

function manufacturerMap(aggregations: unknown): Map<string, string> {
  const map = new Map<string, string>();
  if (!Array.isArray(aggregations)) return map;
  for (const agg of aggregations) {
    if (agg?.attribute_code !== 'manufacturer' || !Array.isArray(agg.options)) continue;
    for (const opt of agg.options) {
      const value = opt?.value != null ? String(opt.value).trim() : '';
      const label = opt?.label != null ? String(opt.label).trim() : '';
      if (value && label) map.set(value, label);
    }
  }
  return map;
}

export function parseLaVaquita(payload: unknown, store: LaVaquitaStoreConfig, limit = 8): Offer[] {
  const products = (payload as any)?.data?.products;
  const items = products?.items;
  if (!Array.isArray(items)) return [];

  const brands = manufacturerMap(products?.aggregations);
  const offers: Offer[] = [];

  for (const item of items) {
    if (!item || typeof item !== 'object') continue;
    if (item.stock_status !== 'IN_STOCK') continue;

    const name = String(item.name || '').replace(/\s+/g, ' ').trim();
    const minPrice = item.price_range?.minimum_price;
    const price = Number(minPrice?.final_price?.value);
    const url = productUrl(store.site, item.url_key, item.url_suffix);
    if (!name || !(price > 0) || !url) continue;

    const regular = Number(minPrice?.regular_price?.value);
    const listPrice = regular > price ? regular : null;

    const brandKey = item.manufacturer != null ? String(item.manufacturer).trim() : '';
    const brand = (brandKey && brands.get(brandKey)) || null;

    const categories = Array.isArray(item.categories)
      ? item.categories.map((c: any) => String(c?.name || '').trim()).filter(Boolean)
      : [];

    offers.push({
      store_id: store.id,
      store_name: store.name,
      name,
      brand,
      price,
      list_price: listPrice,
      url,
      image: cleanImage(item.image?.url),
      ean: extractLaVaquitaEan(item.sku),
      categories,
      payment_label: null,
      payment_price: null,
      savings: listPrice ? Number((listPrice - price).toFixed(2)) : null,
    });

    if (offers.length >= limit) break;
  }

  return offers;
}

export async function searchLaVaquita(
  store: LaVaquitaStoreConfig,
  query: string,
  limit = 8,
): Promise<Offer[]> {
  const endpoint = store.graphql_url || `${store.site.replace(/\/$/, '')}/graphql`;
  const pageSize = Math.min(Math.max(limit * 2, limit), 40);

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      'User-Agent': USER_AGENT,
    },
    body: JSON.stringify({
      query: SEARCH_QUERY,
      variables: { search: query, pageSize },
    }),
    signal: AbortSignal.timeout(12000),
  });

  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }

  const payload = await res.json();
  if (!payload?.data?.products && Array.isArray(payload?.errors) && payload.errors.length > 0) {
    throw new Error(String(payload.errors[0]?.message || 'Error GraphQL en La Vaquita'));
  }

  return parseLaVaquita(payload, store, limit);
}
