// PriceSmart: club de compras con membresía. Su buscador es Bloomreach y se consulta con los datos
// públicos que la tienda envía a cada visitante. No publica código de barras.
// Ver docs/tecnica/tiendas-y-conectores.md
import type { City, Offer } from '../types';

export interface PricesmartStoreConfig {
  id: string;
  name: string;
  kind: string;
  site: string;
  account_id: string;
  auth_key: string;
  domain_key: string;
  /** Club que abastece cada ciudad de `cities.ts`. */
  clubs: Readonly<Record<string, string>>;
}

const SEARCH_URL = 'https://core.dxpapi.com/api/v1/core/';
const USER_AGENT = 'MercadoLista/1.0 (+https://mercadolista.com)';
const PACK_RE = /(\d{1,3})\s*Unidades\s*\/?\s*(\d+(?:[.,]\d+)?)\s*(kg|grs|gr|g|litros|litro|lt|l|ml)\b/i;
const MEASURE_RE = /\d\s*(kg|grs|gr|g|litros|litro|lt|l|ml|unidades|und)\b/i;

/**
 * Deja la medida como la entiende `saleMeasure`: «25 Unidades / 500 g» es 25x500 g, no 25 unidades.
 * Va pegado («12x1.1 L») para que no se lea «x 1» como una sola unidad.
 */
export function nombrePricesmart(title: string): string {
  return title
    .replace(PACK_RE, (_, n, size, unit) => `${n}x${size} ${unit}`)
    .replace(/\s+/g, ' ')
    .trim();
}

export function parsePricesmart(payload: unknown, store: PricesmartStoreConfig, club: string, limit = 8): Offer[] {
  const docs = (payload as any)?.response?.docs;
  if (!Array.isArray(docs)) return [];

  const offers: Offer[] = [];
  for (const doc of docs) {
    const title = String(doc?.title || '').trim();
    // Sin precio o sin existencias en el club, no se puede comprar allí.
    if (!title || doc[`inventory_CO_${club}`] !== 'in stock') continue;
    // Los precios vienen en centavos.
    const scale = 10 ** Number(doc.fractionDigits ?? 2);
    const price = Number(doc[`price_CO_${club}`]) / scale;
    if (!(price > 0) || !doc.slug || !doc.pid) continue;

    let name = nombrePricesmart(title);
    // En lo que se vende por peso, `price` es la bandeja y `sign_price` el kilo.
    const perKilo = Number(doc[`sign_price_CO_${club}`]) / scale;
    if (doc.sold_by_weight_CO === 'true' && perKilo > 0 && !MEASURE_RE.test(name)) {
      name += ` ${Math.round((price / perKilo) * 1000)} g`;
    }

    // Ojo: este sí viene en pesos, no en centavos.
    const before = Number(doc[`original_price_without_saving_CO_${club}`]);
    const listPrice = before > price ? before : null;

    offers.push({
      store_id: store.id,
      store_name: store.name,
      name,
      brand: doc.brand ? String(doc.brand) : null,
      price,
      list_price: listPrice,
      url: `${store.site}/es-co/producto/${encodeURIComponent(doc.slug)}/${encodeURIComponent(doc.pid)}`,
      image: doc.thumb_image || null,
      ean: null,
      categories: [],
      payment_label: null,
      payment_price: null,
      savings: listPrice ? listPrice - price : null,
    });

    if (offers.length >= limit) break;
  }

  return offers;
}

export async function searchPricesmart(store: PricesmartStoreConfig, query: string, city: City, limit = 8): Promise<Offer[]> {
  const club = store.clubs[city.id];
  if (!club) return [];

  const params = new URLSearchParams({
    account_id: store.account_id,
    auth_key: store.auth_key,
    domain_key: store.domain_key,
    view_id: 'CO',
    request_type: 'search',
    search_type: 'keyword',
    q: query,
    // Se piden de más porque luego salen los agotados en el club.
    rows: String(Math.min(limit * 2, 60)),
    start: '0',
    url: 'https://mercadolista.com',
    _br_uid_2: 'uid=0:v=12.0:ts=0:hc=1',
    request_id: String(Date.now()),
    fl: [
      'pid', 'title', 'brand', 'slug', 'thumb_image', 'fractionDigits', 'sold_by_weight_CO',
      `price_CO_${club}`, `sign_price_CO_${club}`, `inventory_CO_${club}`, `original_price_without_saving_CO_${club}`,
    ].join(','),
  });

  const res = await fetch(`${SEARCH_URL}?${params}`, {
    headers: { Accept: 'application/json', 'User-Agent': USER_AGENT },
    signal: AbortSignal.timeout(12000),
  });

  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }

  return parsePricesmart(await res.json(), store, club, limit);
}
