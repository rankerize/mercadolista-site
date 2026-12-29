/**
 * Lectura de búsquedas guardadas y registro de lo que la gente busca (solo en el servidor).
 *
 * Sin SUPABASE_URL y SUPABASE_ANON_KEY todo se consulta en vivo, como antes.
 */
import type { City, Offer, StoreOutcome } from './types';
import { searchStores } from './providers';
import { tiendasPara } from './mercado';
import { buildReport, type MatchMode } from './ranking';
import { alternatesFor } from './categorySynonyms';
import { tokens } from './normalize';
import { hasFilter, parseQuery } from './presentation';
import { closestSeed, isLoggable, searchKey, seedSlug, type SearchKey } from './searchKeys';
import {
  filterOffers,
  mergeOutcomes,
  narrowByWords,
  relevantOffers,
  reportFromOffers,
  type Origin,
  type StoreStatus,
  type Variant,
} from './searchSnapshot';

export interface CachedRow {
  slug: string;
  city: string;
  title: string;
  query: string;
  origin: Origin;
  offers: Offer[];
  stores: StoreStatus[];
  variants: Variant[];
  indexable: boolean;
  refreshed_at: string;
}

export interface SearchResult {
  report: Record<string, any>;
  /** Fecha del guardado; null si se acaba de consultar en vivo. */
  updatedAt: string | null;
  title: string;
  variants: Variant[];
  indexable: boolean;
}

/** El guardado es de las 4 a. m.; con 30 horas de margen se tolera una pasada atrasada. */
export const FRESH_HOURS = 30;
const ROW_TTL_MS = 10 * 60_000;
const LIVE_TTL_MS = 15 * 60_000;
const MAX_ENTRIES = 200;
const BOTS = /bot|crawl|spider|slurp|preview|facebookexternalhit|lighthouse|headless|curl|wget|python/i;

export function cacheConfig(): { url: string; key: string } | null {
  const url = process.env.SUPABASE_URL || import.meta.env?.PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_ANON_KEY || import.meta.env?.PUBLIC_SUPABASE_ANON_KEY;
  return url && key ? { url: String(url).replace(/\/$/, ''), key: String(key) } : null;
}

class Memory<T> {
  private entries = new Map<string, { value: T; expires: number }>();
  constructor(private ttl: number) {}

  get(key: string): T | undefined {
    const entry = this.entries.get(key);
    if (!entry) return undefined;
    if (entry.expires < Date.now()) {
      this.entries.delete(key);
      return undefined;
    }
    return entry.value;
  }

  set(key: string, value: T, ttl = this.ttl): void {
    if (this.entries.size >= MAX_ENTRIES) {
      this.entries.delete(this.entries.keys().next().value as string);
    }
    this.entries.set(key, { value, expires: Date.now() + ttl });
  }

  clear(): void {
    this.entries.clear();
  }
}

const rows = new Memory<CachedRow | null>(ROW_TTL_MS);
const liveResults = new Memory<SearchResult>(LIVE_TTL_MS);

export function clearMemory(): void {
  rows.clear();
  liveResults.clear();
}

async function rest(path: string, init: RequestInit = {}, timeoutMs = 2500): Promise<Response> {
  const config = cacheConfig()!;
  return fetch(`${config.url}/rest/v1/${path}`, {
    ...init,
    headers: {
      apikey: config.key,
      Authorization: `Bearer ${config.key}`,
      'Content-Type': 'application/json',
      ...init.headers,
    },
    signal: AbortSignal.timeout(timeoutMs),
  });
}

export async function getRow(slug: string, city: string): Promise<CachedRow | null> {
  if (!cacheConfig()) return null;
  const memoryKey = `${city}:${slug}`;
  const known = rows.get(memoryKey);
  if (known !== undefined) return known;

  try {
    const res = await rest(
      `search_pages?slug=eq.${encodeURIComponent(slug)}&city=eq.${encodeURIComponent(city)}&limit=1` +
        '&select=slug,city,title,query,origin,offers,stores,variants,indexable,refreshed_at',
    );
    if (!res.ok) return null;
    const row = ((await res.json()) as CachedRow[])[0] ?? null;
    rows.set(memoryKey, row);
    return row;
  } catch {
    // Supabase caído o lento: se consulta en vivo y se vuelve a intentar pronto.
    rows.set(memoryKey, null, 30_000);
    return null;
  }
}

function ageHours(row: CachedRow): number {
  return (Date.now() - Date.parse(row.refreshed_at)) / 3_600_000;
}

function fromRow(row: CachedRow, query: string, offers: Offer[], title: string, mode: MatchMode = 'search'): SearchResult {
  // En categorías cuenta la consulta de la página: de ella salen los sinónimos.
  // Lo guardado de noche trae todas las tiendas.
  const incluye = tiendasPara(query);
  const report = reportFromOffers(
    mode === 'category' ? query : row.query,
    offers.filter((o) => incluye(o.store_id)),
    row.stores.filter((s) => incluye(s.id)),
    mode,
  );
  report.query = query;
  return { report, updatedAt: row.refreshed_at, title, variants: row.variants ?? [], indexable: row.indexable };
}

function enough(offers: Offer[]): boolean {
  return offers.length >= 2;
}

/** Busca en lo guardado, incluida una presentación calculada sobre el producto base. */
export async function findCached(
  query: string,
  city: string,
  key = searchKey(query),
  mode: MatchMode = 'search',
): Promise<SearchResult | null> {
  if (!key) return null;

  if (!hasFilter(key.filter)) {
    const row = await getRow(key.slug, city);
    return row ? fromRow(row, query, row.offers, row.title, mode) : null;
  }

  const base = await getRow(key.baseSlug, city);
  if (base) {
    const offers = filterOffers(base.offers, key.filter, key.seed);
    if (enough(offers)) return fromRow(base, query, offers, key.title);
    return null;
  }

  // «leche colanta six pack»: se parte de «leche» y se filtra por «colanta» y el paquete.
  const words = parseQuery(query).base;
  const seed = closestSeed(words);
  if (!seed) return null;
  const parent = await getRow(seedSlug(seed), city);
  if (!parent) return null;
  const extra = words.filter((word) => !tokens(seed.name).includes(word));
  const offers = filterOffers(narrowByWords(parent.offers, extra), key.filter, seed);
  return enough(offers) ? fromRow(parent, query, offers, key.title) : null;
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timeout')), ms);
    promise.then(resolve, reject).finally(() => clearTimeout(timer));
  });
}

export interface LiveOptions {
  /** Ignora lo guardado: botón «Actualizar precios». */
  live?: boolean;
  timeoutMs?: number;
  /** Productos por tienda en la consulta en vivo. */
  limit?: number;
  /** Las páginas de categoría aceptan sinónimos y exigen que el título nombre el producto. */
  mode?: MatchMode;
}

async function searchLive(
  query: string,
  city: City,
  key: SearchKey | null,
  { timeoutMs = 8000, limit, mode = 'search' }: LiveOptions,
): Promise<SearchResult> {
  const filtered = key && hasFilter(key.filter);
  const incluye = tiendasPara(query);
  const search = (text: string): Promise<StoreOutcome[]> =>
    withTimeout(
      Promise.all([text, ...alternatesFor(text)].map((q) => searchStores(q, city, limit, incluye))).then(mergeOutcomes),
      timeoutMs,
    );
  const title = key?.title ?? query;
  const done = (report: Record<string, any>): SearchResult => {
    report.query = query;
    return { report, updatedAt: null, title, variants: [], indexable: false };
  };

  // Los buscadores de las tiendas entienden mal «paca de 6»: se pide el producto y se filtra aquí.
  if (filtered) {
    const outcomes = await search(key.baseQuery);
    const offers = filterOffers(relevantOffers(key.baseQuery, outcomes), key.filter, key.seed);
    if (enough(offers)) {
      const stores = outcomes.map((o) => ({
        id: o.store_id, name: o.store_name, kind: o.kind, count: o.offers.length, error: o.error ?? null,
      }));
      return done(reportFromOffers(key.baseQuery, offers, stores));
    }
  }

  return done(buildReport(query, await search(query), mode));
}

/** Lo guardado si es reciente; si no, en vivo; y si las tiendas fallan, lo guardado aunque sea viejo. */
export async function getResults(query: string, city: City, options: LiveOptions = {}): Promise<SearchResult> {
  const key = searchKey(query);
  const mode = options.mode ?? 'search';
  const cached = options.live ? null : await findCached(query, city.id, key, mode);
  // Un guardado sin nada que cumpla la regla de la categoría no sirve: se consulta en vivo.
  if (cached?.report.offers.length && cached.updatedAt && (Date.now() - Date.parse(cached.updatedAt)) / 3_600_000 <= FRESH_HOURS) {
    cached.report.city = { id: city.id, name: city.name };
    return cached;
  }

  const memoryKey = `${mode}:${city.id}:${options.limit ?? ''}:${query.toLowerCase()}`;
  let result = options.live ? undefined : liveResults.get(memoryKey);
  if (!result) {
    try {
      result = await searchLive(query, city, key, options);
      // Una respuesta vacía por tiendas caídas no se conserva.
      if (result.report.offers.length > 0) liveResults.set(memoryKey, result);
    } catch (error) {
      if (!cached) throw error;
      result = cached;
    }
  }
  if (result.report.offers.length === 0 && cached) result = cached;
  result.report.city = { id: city.id, name: city.name };
  return result;
}

/**
 * Anota de forma anónima que algo se buscó: término, ciudad y cuántas ofertas hubo.
 * No espera respuesta ni falla la página.
 */
export function logSearch(
  query: string,
  city: string,
  results: number,
  kind: 'busqueda' | 'categoria',
  userAgent: string | null,
): void {
  // Los títulos de las presentaciones traen paréntesis: «Arroz 500 g (libra)».
  if (!cacheConfig() || !isLoggable(query.replace(/[()]/g, ' ')) || BOTS.test(userAgent || '')) return;
  const key = searchKey(query);
  if (!key) return;
  rest('rpc/log_search', {
    method: 'POST',
    body: JSON.stringify({
      p_slug: key.baseSlug,
      p_query: key.baseQuery,
      p_city: city,
      p_results: results,
      p_kind: kind,
    }),
  }).catch(() => {});
}

export interface IndexEntry {
  slug: string;
  title: string;
  origin: Origin;
  variants: Variant[];
  offers_count: number;
  refreshed_at: string;
}

/** Páginas publicables de una ciudad, para el índice y el sitemap. */
export async function listIndexable(city = 'bogota'): Promise<IndexEntry[]> {
  if (!cacheConfig()) return [];
  const memoryKey = `index:${city}`;
  const known = indexCache.get(memoryKey);
  if (known) return known;
  try {
    const res = await rest(
      `search_pages?city=eq.${encodeURIComponent(city)}&indexable=is.true&order=slug&limit=1000` +
        '&select=slug,title,origin,variants,offers_count,refreshed_at',
      {},
      5000,
    );
    if (!res.ok) return [];
    const list = (await res.json()) as IndexEntry[];
    indexCache.set(memoryKey, list);
    return list;
  } catch {
    return [];
  }
}

const indexCache = new Memory<IndexEntry[]>(ROW_TTL_MS);
