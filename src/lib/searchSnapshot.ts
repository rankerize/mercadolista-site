/**
 * Lo que se guarda de cada búsqueda y cómo se vuelve a armar el resultado.
 * Se guardan las ofertas relevantes; el veredicto y las presentaciones se calculan al leer,
 * así el long tail no cuesta peticiones ni espacio extra.
 */
import { dedupe, buildReport, type MatchMode } from './ranking';
import { normalize, tokens, relevance, requiredMatchRatio } from './normalize';
import {
  filterSlug,
  filterTitle,
  matchesFilter,
  parseName,
  type PresentationFilter,
} from './presentation';
import { seedSlug } from './searchKeys';
import type { Seed } from './searchSeeds';
import type { Offer, StoreOutcome } from './types';

export interface StoreStatus {
  id: string;
  name: string;
  kind: string;
  count: number;
  error: string | null;
}

export interface Variant {
  slug: string;
  title: string;
  offers: number;
  stores: number;
  min: number;
}

export type Origin = 'catalogo' | 'categoria' | 'busqueda';

export interface SnapshotRow {
  slug: string;
  city: string;
  title: string;
  query: string;
  origin: Origin;
  offers: Offer[];
  stores: StoreStatus[];
  variants: Variant[];
  offers_count: number;
  stores_count: number;
  min_price: number | null;
  indexable: boolean;
}

// Con 25 tiendas en Bogotá, «portátil» pasa de 600 y el recorte quitaría los más caros.
const MAX_STORED = 1000;
/** Lo que se pinta en una página; el resto sigue disponible para las presentaciones. */
export const MAX_SHOWN = 120;
/** Dos presentaciones que comparten casi las mismas ofertas son la misma página. */
const SAME_PAGE = 0.6;
const MAX_VARIANTS = 24;
/** Con menos tiendas respondiendo no se reemplaza un guardado bueno por uno a medias. */
export const MIN_STORES_OK = 5;

function offerKey(offer: { store_id: string; url?: string | null; name: string }): string {
  return `${offer.store_id}:${offer.url || offer.name}`;
}

/** Ofertas que el comparador consideraría relevantes para la consulta. */
export function relevantOffers(query: string, outcomes: StoreOutcome[], mode: MatchMode = 'search'): Offer[] {
  return reportOffers(buildReport(query, outcomes, mode), outcomes);
}

/** Las ofertas originales, con todos sus datos, que quedaron en un reporte. */
function reportOffers(report: Record<string, any>, outcomes: StoreOutcome[]): Offer[] {
  const raw = new Map<string, Offer>();
  for (const offer of dedupe(outcomes.flatMap((o) => o.offers))) raw.set(offerKey(offer), offer);
  return report.offers
    .map((payload: any) => raw.get(offerKey(payload)))
    .filter((offer: Offer | undefined): offer is Offer => Boolean(offer));
}

/**
 * Una misma fila sirve a la página de categoría y a la búsqueda libre, que filtran distinto:
 * se guarda lo que acepta cualquiera de las dos y al leer cada una aplica su regla.
 */
function categoryOffers(query: string, category: string, outcomes: StoreOutcome[]): Offer[] {
  const reports = [buildReport(category, outcomes, 'category'), buildReport(query, outcomes)];
  const strict = reports.filter((report) => !report.relaxed);
  return dedupe((strict.length > 0 ? strict : reports.slice(1)).flatMap((report) => reportOffers(report, outcomes)));
}

/** ¿El nombre es de verdad ese producto, y no algo que solo lo menciona? */
export function isProduct(seed: Seed, offer: Offer): boolean {
  const name = normalize(offer.name);
  const words = tokens(offer.name);
  if (words.length === 0) return false;
  if (seed.exclude.some((word) => name.includes(word))) return false;
  const brand = new Set(tokens(offer.brand || ''));
  const head = words.find((word) => !brand.has(word)) ?? words[0];
  return seed.heads.includes(words[0]) || seed.heads.includes(head);
}

export function filterOffers(offers: Offer[], filter: PresentationFilter, seed: Seed | null): Offer[] {
  return offers.filter(
    (offer) => (!seed || isProduct(seed, offer)) && matchesFilter(parseName(offer.name), filter),
  );
}

/** Ofertas que además contienen las palabras que sobran del producto base («colanta»). */
export function narrowByWords(offers: Offer[], words: string[]): Offer[] {
  const query = words.join(' ');
  const needed = requiredMatchRatio(query);
  return offers.filter((offer) => relevance(query, offer.name, offer.brand) + 1e-9 >= needed);
}

/** Presentaciones con suficientes ofertas como para merecer su propia página. */
export function deriveVariants(seed: Seed, offers: Offer[]): Variant[] {
  if (!seed.grocery) return [];
  const products = offers
    .filter((offer) => isProduct(seed, offer))
    .map((offer) => ({ offer, presentation: parseName(offer.name) }))
    .filter(({ presentation }) => !presentation.combo);

  const filters = new Map<string, PresentationFilter>();
  const add = (filter: PresentationFilter) => filters.set(filterSlug(filter), filter);
  for (const { presentation } of products) {
    const { unit, size, count } = presentation;
    if (count >= 2) {
      add({ unit: null, size: null, pack: count });
      if (size && unit) add({ unit, size, pack: count });
    } else if (size && unit) {
      add({ unit, size, pack: null });
    }
  }

  const variants: Variant[] = [];
  const members = new Map<string, Set<string>>();
  for (const [suffix, filter] of filters) {
    const matched = products.filter(({ presentation }) => matchesFilter(presentation, filter));
    const stores = new Set(matched.map(({ offer }) => offer.store_id)).size;
    if (matched.length < 3 || stores < 2 || matched.length === offers.length) continue;
    const slug = `${seedSlug(seed)}-${suffix}`;
    members.set(slug, new Set(matched.map(({ offer }) => offerKey(offer))));
    variants.push({
      slug,
      title: filterTitle(seed.name, filter),
      offers: matched.length,
      stores,
      min: Math.min(...matched.map(({ offer }) => offer.price)),
    });
  }

  return withoutNearDuplicates(variants, members).slice(0, MAX_VARIANTS);
}

/** «375 g», «380 g» y «390 g» traen casi las mismas ofertas: queda la de más resultados. */
function withoutNearDuplicates(variants: Variant[], members: Map<string, Set<string>>): Variant[] {
  const roundness = (slug: string) => (/-(1-litro|\d+-litros|\d+-kg|500-g|250-g|x\d+)$/.test(slug) ? 0 : 1);
  const ordered = [...variants].sort(
    (a, b) => b.offers - a.offers || roundness(a.slug) - roundness(b.slug) || a.slug.localeCompare(b.slug),
  );
  const kept: Variant[] = [];
  for (const variant of ordered) {
    const mine = members.get(variant.slug)!;
    const repeated = kept.some((other) => {
      const theirs = members.get(other.slug)!;
      let shared = 0;
      for (const key of mine) if (theirs.has(key)) shared++;
      return shared / (mine.size + theirs.size - shared) >= SAME_PAGE;
    });
    if (!repeated) kept.push(variant);
  }
  return kept;
}

export interface Target {
  slug: string;
  city: string;
  title: string;
  queries: string[];
  origin: Origin;
  seed: Seed | null;
  /** Búsqueda de la gente que ya se repitió lo suficiente para volverse categoría. */
  promoted?: boolean;
  /** Consulta de la página de categoría que lee esta misma fila. */
  category?: string;
}

/** Junta lo que respondieron las tiendas a varias consultas sobre el mismo producto. */
export function mergeOutcomes(groups: StoreOutcome[][]): StoreOutcome[] {
  const byStore = new Map<string, StoreOutcome>();
  for (const outcomes of groups) {
    for (const outcome of outcomes) {
      const current = byStore.get(outcome.store_id);
      if (!current) {
        byStore.set(outcome.store_id, { ...outcome, offers: [...outcome.offers] });
        continue;
      }
      current.offers.push(...outcome.offers);
      // Si una consulta de la tienda sí respondió, la tienda no está caída.
      if (!outcome.error) current.error = null;
    }
  }
  return [...byStore.values()].map((outcome) => ({ ...outcome, offers: dedupe(outcome.offers) }));
}

/** Fila para guardar, o null si lo que se obtuvo no es confiable. */
export function buildRow(target: Target, outcomes: StoreOutcome[]): SnapshotRow | null {
  const okStores = outcomes.filter((o) => !o.error).length;
  if (okStores < MIN_STORES_OK) return null;

  const query = target.queries[0];
  let offers = target.category ? categoryOffers(query, target.category, outcomes) : relevantOffers(query, outcomes);
  // En «leche» sobran las galletas y el champú: en el mercado conocido queda solo el producto.
  if (target.seed?.grocery) {
    const products = offers.filter((offer) => isProduct(target.seed!, offer));
    if (products.length >= 4) offers = products;
  }
  offers = offers.sort((a, b) => a.price - b.price).slice(0, MAX_STORED);
  if (offers.length === 0) return null;

  const storesWithOffers = new Set(offers.map((o) => o.store_id)).size;
  const solid = offers.length >= 4 && storesWithOffers >= 2;
  const indexable =
    solid && (target.origin === 'catalogo' || (target.origin === 'busqueda' && Boolean(target.promoted)));

  return {
    slug: target.slug,
    city: target.city,
    title: target.title,
    query,
    origin: target.origin,
    offers,
    stores: outcomes.map((o) => ({
      id: o.store_id,
      name: o.store_name,
      kind: o.kind,
      count: o.offers.length,
      error: o.error ?? null,
    })),
    variants: target.seed ? deriveVariants(target.seed, offers) : [],
    offers_count: offers.length,
    stores_count: storesWithOffers,
    min_price: offers[0].price,
    indexable,
  };
}

/** Recorta sin dejar fuera a las tiendas caras: por turnos, lo más barato de cada una. */
export function spreadByStore(offers: Offer[], max = MAX_SHOWN): Offer[] {
  if (offers.length <= max) return offers;
  const queues = new Map<string, Offer[]>();
  for (const offer of [...offers].sort((a, b) => a.price - b.price)) {
    if (!queues.has(offer.store_id)) queues.set(offer.store_id, []);
    queues.get(offer.store_id)!.push(offer);
  }
  const picked: Offer[] = [];
  for (let turn = 0; picked.length < max; turn++) {
    for (const queue of queues.values()) {
      if (queue[turn] && picked.length < max) picked.push(queue[turn]);
    }
  }
  return picked;
}

/** Reconstruye el reporte del comparador a partir de ofertas guardadas. */
export function reportFromOffers(
  query: string,
  all: Offer[],
  stores: StoreStatus[],
  mode: MatchMode = 'search',
): Record<string, any> {
  const byStore = (offers: Offer[]): StoreOutcome[] => stores.map((store) => ({
    store_id: store.id,
    store_name: store.name,
    kind: store.kind,
    offers: offers.filter((offer) => offer.store_id === store.id),
    error: store.error,
  }));
  // Primero la regla y después el recorte, para no gastar el cupo en ofertas que no van.
  if (all.length <= MAX_SHOWN) return buildReport(query, byStore(all), mode);
  const previo = buildReport(query, byStore(all), mode);
  const grupoDe = new Map<string, number>(previo.offers.map((offer: any) => [offerKey(offer), offer.grupo]));
  const pertinentes = reportOffers(previo, byStore(all));
  // Lo que se pidió ocupa el cupo primero: las fundas, por baratas, dejaban fuera a los celulares.
  const elegidas: Offer[] = [];
  for (const grupo of [0, 1, 2]) {
    const suyas = pertinentes.filter((offer) => grupoDe.get(offerKey(offer)) === grupo);
    elegidas.push(...spreadByStore(suyas, MAX_SHOWN - elegidas.length));
  }
  return buildReport(query, byStore(elegidas), mode);
}
