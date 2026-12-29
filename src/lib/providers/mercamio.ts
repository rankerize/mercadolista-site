// Supermercados Mercamío (Cali y Bogotá): consulta la API pública de búsqueda que usa
// mercamio.com (plataforma Waco Ecommerce). Publica código EAN-13 y precios por sucursal.
import type { City, Offer } from '../types';
import { cleanEan } from '../normalize';

export interface MercamioStoreConfig {
  id: string;
  name: string;
  kind: string;
  site: string;
  /** Identificador del comercio en el header `at-business` (ej. `mercamio`). */
  business_id: string;
  /** URL base del backend (por defecto `https://wacoecommerce-js4zy.ondigitalocean.app`). */
  api_root?: string;
  /** Sucursal que abastece cada ciudad de `cities.ts`. */
  offices: Readonly<Record<string, string>>;
}

const DEFAULT_API_ROOT = 'https://wacoecommerce-js4zy.ondigitalocean.app';
const USER_AGENT = 'MercadoLista/1.0 (+https://mercadolista.com)';
const MEASURE_RE = /\d\s*(kg|kilogramos?|kilos?|grs|gr|g|litros?|lts?|l|ml|mililitros)\b/i;
const KILO_ONLY_RE = /^(kilos?|kilogramos?|kg)$/i;

interface MercamioBranchOffice {
  id?: string | null;
  price?: number | null;
  price_neto?: number | null;
  discount?: number | null;
  quantity_pum?: number | null;
  stock?: number | null;
}

interface MercamioProduct {
  id?: string | null;
  inactive?: boolean | null;
  withoutStock?: boolean | null;
  bar_code?: string | null;
  title?: string | null;
  subTitle?: string | null;
  brand?: string | null;
  main_category_name?: string | null;
  price?: number | null;
  price_neto?: number | null;
  countType?: string | null;
  unit_measurement?: string | null;
  unit_measurement_pum?: string | null;
  photoUrl?: string | null;
  stock_branch_offices?: MercamioBranchOffice[] | null;
  offices_ids_with_stock?: string[] | null;
}

function formatMercamioName(product: MercamioProduct, office: MercamioBranchOffice): string {
  const title = String(product.title || '').replace(/\s+/g, ' ').trim();
  if (!title) return '';
  if (MEASURE_RE.test(title)) return title;

  const subTitle = String(product.subTitle || '').replace(/\s+/g, ' ').trim();
  if (subTitle) {
    if (KILO_ONLY_RE.test(subTitle)) {
      const qty = Number(office.quantity_pum || 0);
      return qty > 0 && qty !== 1000 ? `${title} ${qty} g` : `${title} 1 kg`;
    }
    return `${title} ${subTitle}`;
  }

  const qty = Number(office.quantity_pum || 0);
  const unitPum = String(product.unit_measurement_pum || '').trim().toLowerCase();
  if (qty > 0 && (unitPum === 'g' || unitPum === 'ml' || unitPum === 'kg' || unitPum === 'l')) {
    return `${title} ${qty} ${unitPum}`;
  }

  return title;
}

export function parseMercamio(
  payload: unknown,
  store: MercamioStoreConfig,
  officeId: string,
  limit = 8
): Offer[] {
  const products = (payload as any)?.data?.products;
  if (!Array.isArray(products)) return [];

  const site = store.site.replace(/\/$/, '');
  const offers: Offer[] = [];

  for (const product of products as MercamioProduct[]) {
    if (!product || typeof product !== 'object') continue;
    if (product.inactive || product.withoutStock) continue;

    const id = String(product.id || '').trim();
    if (!id) continue;

    if (Array.isArray(product.offices_ids_with_stock) && !product.offices_ids_with_stock.includes(officeId)) {
      continue;
    }

    const branches = Array.isArray(product.stock_branch_offices) ? product.stock_branch_offices : [];
    const office = branches.find((b) => b?.id === officeId);
    if (!office) continue;
    if (typeof office.stock === 'number' && office.stock <= 0) continue;

    const rawPrice = Number(office.price || product.price || 0);
    const netPrice = Number(office.price_neto || product.price_neto || rawPrice);
    const price = netPrice > 0 ? netPrice : rawPrice;
    if (!(price > 0)) continue;

    const listPrice = rawPrice > price ? rawPrice : null;
    const name = formatMercamioName(product, office);
    if (!name) continue;

    const brand = product.brand ? String(product.brand).trim() || null : null;
    const image = product.photoUrl ? String(product.photoUrl).trim() || null : null;
    const category = product.main_category_name ? String(product.main_category_name).trim() : '';

    offers.push({
      store_id: store.id,
      store_name: store.name,
      name,
      brand,
      price,
      list_price: listPrice,
      url: `${site}/product/${encodeURIComponent(id)}`,
      image,
      ean: cleanEan(product.bar_code),
      categories: category ? [category] : [],
      payment_label: null,
      payment_price: null,
      savings: listPrice ? listPrice - price : null,
    });

    if (offers.length >= limit) break;
  }

  return offers;
}

export async function searchMercamio(
  store: MercamioStoreConfig,
  query: string,
  city: City,
  limit = 8
): Promise<Offer[]> {
  const officeId = store.offices[city.id];
  const q = query.trim();
  if (!officeId || !q) return [];

  const apiRoot = (store.api_root || DEFAULT_API_ROOT).replace(/\/$/, '');
  const params = new URLSearchParams({
    query: q,
    page: '0',
    limit: String(Math.min(limit * 2, 40)),
    'filter[office_id]': officeId,
  });

  const res = await fetch(`${apiRoot}/api/v1/search/products?${params}`, {
    headers: {
      'Accept': 'application/json',
      'at-business': store.business_id,
      'x-office': officeId,
      'User-Agent': USER_AGENT,
    },
    signal: AbortSignal.timeout(12000),
  });

  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }

  const payload = await res.json();
  return parseMercamio(payload, store, officeId, limit);
}
