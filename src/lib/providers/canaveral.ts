// Supertiendas Cañaveral (Cali / Valle del Cauca): consulta la API GraphQL pública de Instaleap
// que usa domicilioscanaveral.com. Publica código EAN-13 en productos empacados.
import type { City, Offer } from '../types';
import { cleanEan } from '../normalize';

export interface CanaveralStoreConfig {
  id: string;
  name: string;
  kind: string;
  site: string;
  /** Identificador del comercio en Instaleap (ej. `CANAVERAL`). */
  client_id: string;
  /** Código de sucursal en Instaleap (ej. `020` en Cali). */
  store_reference: string;
  /** Ruta GraphQL de Instaleap (por defecto `https://nextgentheadless.instaleap.io/api/v3`). */
  api_url?: string;
}

const DEFAULT_API_URL = 'https://nextgentheadless.instaleap.io/api/v3';
const USER_AGENT = 'MercadoLista/1.0 (+https://mercadolista.com)';
const MEASURE_RE = /\d\s*(kg|kilogramos?|kilos?|grs|gr|g|litros?|lts?|l|ml|mililitros|unidades|unds?|unid)\b/i;

const SEARCH_QUERY = `query SearchProducts($searchProductsInput: SearchProductsInput!) {
  searchProducts(searchProductsInput: $searchProductsInput) {
    products {
      sku
      name
      price
      brand
      slug
      ean
      unit
      subUnit
      subQty
      isAvailable
      stock
      photosUrl
      promotion {
        type
        isActive
        conditions {
          price
          quantity
        }
      }
      categories {
        name
      }
    }
  }
}`;

interface InstaleapCondition {
  price?: number | null;
  quantity?: number | null;
}

interface InstaleapPromotion {
  type?: string | null;
  isActive?: boolean | null;
  conditions?: InstaleapCondition[] | null;
}

interface InstaleapProduct {
  sku?: string | null;
  name?: string | null;
  price?: number | null;
  brand?: string | null;
  slug?: string | null;
  ean?: unknown[] | string | null;
  unit?: string | null;
  subUnit?: string | null;
  subQty?: number | null;
  isAvailable?: boolean | null;
  stock?: number | null;
  photosUrl?: string[] | null;
  promotion?: InstaleapPromotion | null;
  categories?: Array<{ name?: string | null }> | null;
}

function extractEan(raw: unknown): string | null {
  if (Array.isArray(raw)) {
    for (const code of raw) {
      const cleaned = cleanEan(code);
      if (cleaned) return cleaned;
    }
    return null;
  }
  return cleanEan(raw);
}

function formatName(product: InstaleapProduct): string {
  const rawName = String(product.name || '').replace(/\s+/g, ' ').trim();
  if (!rawName || MEASURE_RE.test(rawName)) return rawName;

  const unit = String(product.unit || '').trim().toLowerCase();
  const subUnit = String(product.subUnit || '').trim().toLowerCase();
  const subQty = Number(product.subQty || 0);

  if (unit === 'kg') {
    if (subUnit === 'g' && subQty > 0 && subQty !== 1000) {
      return `${rawName} ${subQty} g`;
    }
    return `${rawName} 1 kg`;
  }

  if (subQty > 0 && (subUnit === 'g' || subUnit === 'kg' || subUnit === 'ml' || subUnit === 'l')) {
    return `${rawName} ${subQty} ${subUnit}`;
  }

  return rawName;
}

function resolvePrice(basePrice: number, promotion?: InstaleapPromotion | null): { price: number; listPrice: number | null } {
  if (promotion?.isActive && promotion.type === 'specialPrice' && Array.isArray(promotion.conditions)) {
    const cond = promotion.conditions[0];
    const minQty = Number(cond?.quantity ?? 0);
    const promoPrice = Number(cond?.price ?? 0);
    if (minQty <= 1 && promoPrice > 0 && promoPrice < basePrice) {
      return { price: promoPrice, listPrice: basePrice };
    }
  }
  return { price: basePrice, listPrice: null };
}

export function parseCanaveral(payload: unknown, store: CanaveralStoreConfig, limit = 8): Offer[] {
  const products = (payload as any)?.data?.searchProducts?.products;
  if (!Array.isArray(products)) return [];

  const site = store.site.replace(/\/$/, '');
  const offers: Offer[] = [];

  for (const product of products as InstaleapProduct[]) {
    if (!product || typeof product !== 'object') continue;
    if (product.isAvailable === false) continue;
    if (typeof product.stock === 'number' && product.stock <= 0) continue;

    const name = formatName(product);
    const slug = String(product.slug || '').trim();
    const basePrice = Number(product.price || 0);
    if (!name || !slug || !(basePrice > 0)) continue;

    const { price, listPrice } = resolvePrice(basePrice, product.promotion);
    const image = Array.isArray(product.photosUrl) && product.photosUrl[0] ? String(product.photosUrl[0]) : null;
    const brand = product.brand ? String(product.brand).trim() || null : null;
    const categories = Array.isArray(product.categories)
      ? product.categories.map((c) => String(c?.name || '').trim()).filter(Boolean)
      : [];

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
      categories,
      payment_label: null,
      payment_price: null,
      savings: listPrice ? listPrice - price : null,
    });

    if (offers.length >= limit) break;
  }

  return offers;
}

export async function searchCanaveral(
  store: CanaveralStoreConfig,
  query: string,
  _city?: City,
  limit = 8
): Promise<Offer[]> {
  const q = query.trim();
  if (!q) return [];

  const res = await fetch(store.api_url || DEFAULT_API_URL, {
    method: 'POST',
    headers: {
      'Accept': 'application/json',
      'Content-Type': 'application/json',
      'Origin': store.site.replace(/\/$/, ''),
      'User-Agent': USER_AGENT,
    },
    body: JSON.stringify({
      operationName: 'SearchProducts',
      variables: {
        searchProductsInput: {
          clientId: store.client_id,
          storeReference: store.store_reference,
          search: { query: q },
          pageSize: Math.min(limit * 2, 48),
          currentPage: 1,
        },
      },
      query: SEARCH_QUERY,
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

  return parseCanaveral(payload, store, limit);
}
