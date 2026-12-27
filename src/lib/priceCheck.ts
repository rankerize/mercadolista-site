/**
 * Revisa el precio actual de los productos seguidos. No toca la base de datos:
 * recibe qué revisar y devuelve los precios encontrados.
 */
import { findCity } from './cities';
import { STORES } from './providers';
import { fetchVtexProduct, searchVtex } from './providers/vtex';
import { searchAlgolia } from './providers/algolia';
import { searchFalabella } from './providers/falabella';
import type { Offer } from './types';

/** Una oferta a revisar. `ids` agrupa a todas las personas que la siguen en esa ciudad. */
export interface CheckTarget {
  ids: string[];
  store_id: string;
  product_name: string;
  url: string;
  ean: string | null;
  city: string;
}

export interface PriceResult {
  id: string;
  price: number;
  list_price: number | null;
}

export type CheckStatus = 'found' | 'not-found' | 'error' | 'skipped';

export interface CheckDetail {
  store_id: string;
  product_name: string;
  city: string;
  status: CheckStatus;
  price?: number;
  message?: string;
}

export function urlKey(value: string): string {
  try {
    const url = new URL(value);
    const path = decodeURIComponent(url.pathname).replace(/\/+$/, '').toLowerCase();
    return `${url.hostname.replace(/^www\./, '').toLowerCase()}${path}`;
  } catch {
    return '';
  }
}

/**
 * Solo acepta el mismo producto: misma dirección o, si cambió, el mismo código de barras
 * cuando hay uno solo. Nunca adivina por parecido de nombre.
 */
export function findOffer(offers: Offer[], target: Pick<CheckTarget, 'url' | 'ean'>): Offer | null {
  const wanted = urlKey(target.url);
  const byUrl = wanted ? offers.find((o) => urlKey(o.url) === wanted) : undefined;
  if (byUrl) return byUrl;
  if (!target.ean) return null;
  const byEan = offers.filter((o) => o.ean === target.ean);
  return byEan.length === 1 ? byEan[0] : null;
}

export function vtexLinkText(url: string): string | null {
  const match = urlKey(url).match(/\/([^/]+)\/p$/);
  return match ? match[1] : null;
}

export async function lookupOffer(target: CheckTarget): Promise<Offer | null> {
  const store = STORES.find((s) => s.id === target.store_id);
  if (!store) throw new Error(`tienda desconocida: ${target.store_id}`);
  // La dirección la envió un navegador: solo se usa si es del sitio de esa tienda,
  // y las consultas van siempre a las direcciones configuradas, nunca a la guardada.
  const host = urlKey(target.url).split('/')[0];
  if (host !== new URL(store.site).hostname.replace(/^www\./, '')) {
    throw new Error('la dirección no es de esa tienda');
  }
  const city = findCity(target.city);

  if (store.type === 'vtex') {
    const linkText = vtexLinkText(target.url);
    if (linkText) {
      const exact = findOffer(await fetchVtexProduct(store, linkText, city), target);
      if (exact) return exact;
    }
    return findOffer(await searchVtex(store, target.product_name, city, 50), target);
  }
  const offers = store.type === 'algolia'
    ? await searchAlgolia(store, target.product_name, 50)
    : await searchFalabella(store, target.product_name, 50);
  return findOffer(offers, target);
}

export interface RunOptions {
  lookup?: (target: CheckTarget) => Promise<Offer | null>;
  /** Pausa entre consultas, para no saturar a las tiendas. */
  delayMs?: number;
  sleep?: (ms: number) => Promise<void>;
  /** Errores seguidos tras los que se deja de consultar una tienda en esta pasada. */
  maxStoreErrors?: number;
}

export async function runChecks(targets: CheckTarget[], options: RunOptions = {}) {
  const {
    lookup = lookupOffer,
    delayMs = 3000,
    sleep = (ms: number) => new Promise<void>((done) => setTimeout(done, ms)),
    maxStoreErrors = 3,
  } = options;
  const results: PriceResult[] = [];
  const details: CheckDetail[] = [];
  const errorsInARow = new Map<string, number>();
  let requested = 0;

  for (const target of targets) {
    const base = { store_id: target.store_id, product_name: target.product_name, city: target.city };
    if ((errorsInARow.get(target.store_id) || 0) >= maxStoreErrors) {
      details.push({ ...base, status: 'skipped', message: 'la tienda está fallando' });
      continue;
    }
    if (requested++ > 0) await sleep(delayMs);
    try {
      const offer = await lookup(target);
      errorsInARow.set(target.store_id, 0);
      if (!offer || !Number.isFinite(offer.price) || offer.price <= 0) {
        details.push({ ...base, status: 'not-found' });
        continue;
      }
      const listPrice = offer.list_price && offer.list_price > 0 ? offer.list_price : null;
      for (const id of target.ids) results.push({ id, price: offer.price, list_price: listPrice });
      details.push({ ...base, status: 'found', price: offer.price });
    } catch (err) {
      errorsInARow.set(target.store_id, (errorsInARow.get(target.store_id) || 0) + 1);
      details.push({ ...base, status: 'error', message: err instanceof Error ? err.message.slice(0, 140) : 'error' });
    }
  }

  const count = (status: CheckStatus) => details.filter((d) => d.status === status).length;
  return {
    results,
    details,
    summary: {
      targets: targets.length,
      found: count('found'),
      not_found: count('not-found'),
      errors: count('error'),
      skipped: count('skipped'),
    },
  };
}
