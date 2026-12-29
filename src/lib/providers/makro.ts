// Makro Colombia: supermercado mayorista (venta por unidad y por paca, sin membresía).
// Consulta la API pública GraphQL v3 de Instaleap que alimenta tienda.makro.com.co.
// Publica precios por ciudad/tienda, inventario y código de barras EAN-13.
import type { City, Offer } from '../types';
import { cleanEan } from '../normalize';

export interface MakroStoreConfig {
  id: string;
  name: string;
  kind: string;
  site: string;
  /** Identificador del comercio en Instaleap (`MAKRO`). */
  client_id: string;
  /** Endpoint GraphQL público v3 de Instaleap. */
  api_url?: string;
  /** Código `storeReference` que abastece cada ciudad de `cities.ts`. */
  stores: Readonly<Record<string, string>>;
}

const DEFAULT_API_URL = 'https://nextgentheadless.instaleap.io/api/v3';
const USER_AGENT = 'MercadoLista/1.0 (+https://mercadolista.com)';

const SEARCH_PRODUCTS_QUERY = `query SearchProducts($searchProductsInput: SearchProductsInput!) {
  searchProducts(searchProductsInput: $searchProductsInput) {
    products {
      sku
      name
      price
      brand
      ean
      slug
      isAvailable
      isActive
      stock
      photosUrl
      unit
      subUnit
      subQty
      promotion {
        type
        isActive
        description
        conditions {
          quantity
          price
        }
      }
      categories {
        name
      }
    }
  }
}`;

// «500GX25U» / «1.1LX6U» -> «25x500 G» / «6x1.1 L» para que `saleMeasure` y `unitPrice` multipliquen.
const MULTIPACK_RE =
  /(\d+(?:[.,]\d+)?)\s*(kg|grs|gr|g|lts|lt|l|ml)\s*[x×]\s*(\d{1,3})\s*(?:unidades|unidad|unds|und|unid|uds|un|u)\b/gi;
// «45GEN30U» / «400GEN20U» es el peso total repartido en sobres/tajadas (confirmado por `subQty`).
const SPLIT_PACK_RE =
  /(\d+(?:[.,]\d+)?)\s*(kg|grs|gr|g|lts|lt|l|ml)\s*en\s*(\d{1,3})\s*(?:unidades|unidad|unds|und|unid|uds|un|u)\b/gi;
// «30U» / «90U» en huevos u otros conteos por unidad.
const TRAILING_U_RE = /(?<=\s)(\d{1,3})\s*u\b/gi;

interface MakroPromotionCondition {
  quantity?: number | null;
  qty?: number | null;
  price?: number | null;
}

interface MakroPromotion {
  type?: string | null;
  isActive?: boolean | null;
  description?: string | null;
  conditions?: MakroPromotionCondition[] | null;
}

interface MakroProduct {
  sku?: string | null;
  name?: string | null;
  price?: number | null;
  brand?: string | null;
  ean?: string[] | string | null;
  slug?: string | null;
  isAvailable?: boolean | null;
  isActive?: boolean | null;
  stock?: number | null;
  photosUrl?: string[] | null;
  unit?: string | null;
  subUnit?: string | null;
  subQty?: number | null;
  promotion?: MakroPromotion | MakroPromotion[] | null;
  categories?: Array<{ name?: string | null } | null> | null;
}

/**
 * Normaliza la notación de empaques de Makro («500GX25U», «45GEN30U», «30U») para que
 * `saleMeasure` y `unitPrice` calculen bien el precio por kilo, litro o unidad.
 */
export function nombreMakro(title: string): string {
  return title
    .replace(MULTIPACK_RE, (_, size, unit, count) => `${count}x${size} ${unit}`)
    .replace(SPLIT_PACK_RE, (_, size, unit) => `${size} ${unit}`)
    .replace(TRAILING_U_RE, '$1 und')
    .replace(/\s+/g, ' ')
    .trim();
}

function singleUnitPromoPrice(promotion: MakroProduct['promotion'], basePrice: number): number | null {
  if (!promotion) return null;
  const promos = Array.isArray(promotion) ? promotion : [promotion];
  let best: number | null = null;

  for (const promo of promos) {
    if (!promo || typeof promo !== 'object' || promo.isActive === false) continue;
    const conditions = Array.isArray(promo.conditions) ? promo.conditions : [];
    for (const cond of conditions) {
      if (!cond || typeof cond !== 'object') continue;
      // Solo promociones válidas desde 1 unidad; descuentos mayoristas (ej. qty: 3) no cambian el precio unitario.
      const qty = Number(cond.quantity ?? cond.qty ?? 0);
      const promoPrice = Number(cond.price ?? 0);
      if (qty === 1 && promoPrice > 0 && promoPrice < basePrice) {
        if (best === null || promoPrice < best) {
          best = promoPrice;
        }
      }
    }
  }

  return best;
}

function extractEan(raw: MakroProduct['ean']): string | null {
  if (Array.isArray(raw)) {
    for (const item of raw) {
      const cleaned = cleanEan(item);
      if (cleaned) return cleaned;
    }
    return null;
  }
  return cleanEan(raw);
}

function extractCategories(raw: MakroProduct['categories']): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const cat of raw) {
    const name = String(cat?.name || '').trim();
    if (!name || seen.has(name)) continue;
    seen.add(name);
    result.push(name);
  }
  return result;
}

export function parseMakro(payload: unknown, store: MakroStoreConfig, limit = 8): Offer[] {
  const products = (payload as any)?.data?.searchProducts?.products;
  if (!Array.isArray(products)) return [];

  const site = store.site.replace(/\/$/, '');
  const offers: Offer[] = [];

  for (const product of products as MakroProduct[]) {
    if (!product || typeof product !== 'object') continue;
    if (product.isAvailable === false || product.isActive === false) continue;
    if (typeof product.stock === 'number' && product.stock <= 0) continue;

    const basePrice = Number(product.price);
    if (!Number.isFinite(basePrice) || basePrice <= 0) continue;

    const name = nombreMakro(String(product.name || ''));
    const slug = String(product.slug || '').trim().replace(/^\/+/, '');
    if (!name || !slug) continue;

    const promoPrice = singleUnitPromoPrice(product.promotion, basePrice);
    const price = promoPrice ?? basePrice;
    const listPrice = promoPrice !== null ? basePrice : null;

    const brand = product.brand ? String(product.brand).trim() || null : null;
    const image =
      Array.isArray(product.photosUrl) && product.photosUrl.length > 0
        ? String(product.photosUrl[0] || '').trim() || null
        : null;

    offers.push({
      store_id: store.id,
      store_name: store.name,
      name,
      brand,
      price,
      list_price: listPrice,
      url: `${site}/p/${encodeURIComponent(slug)}`,
      image,
      ean: extractEan(product.ean),
      categories: extractCategories(product.categories),
      payment_label: null,
      payment_price: null,
      savings: listPrice !== null ? listPrice - price : null,
    });

    if (offers.length >= limit) break;
  }

  return offers;
}

export async function searchMakro(
  store: MakroStoreConfig,
  query: string,
  city: City,
  limit = 8
): Promise<Offer[]> {
  const storeReference = store.stores[city.id];
  const q = query.trim();
  if (!storeReference || !q) return [];

  const site = store.site.replace(/\/$/, '');
  const apiUrl = store.api_url || DEFAULT_API_URL;
  const pageSize = Math.min(Math.max(limit * 2, 16), 50);

  const res = await fetch(apiUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Accept': 'application/json',
      'Origin': site,
      'Referer': `${site}/`,
      'User-Agent': USER_AGENT,
    },
    body: JSON.stringify({
      query: SEARCH_PRODUCTS_QUERY,
      variables: {
        searchProductsInput: {
          clientId: store.client_id,
          storeReference,
          search: [{ query: q }],
          pageSize,
          currentPage: 1,
        },
      },
    }),
    signal: AbortSignal.timeout(12000),
  });

  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }

  const payload = await res.json();
  if (Array.isArray(payload?.errors) && payload.errors.length > 0 && !payload?.data?.searchProducts) {
    throw new Error(String(payload.errors[0]?.message || 'GraphQL error'));
  }

  return parseMakro(payload, store, limit);
}
