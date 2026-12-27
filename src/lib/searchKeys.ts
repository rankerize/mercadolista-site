/**
 * Convierte una búsqueda en la clave con la que se guarda y en su URL.
 * «leche de 1 litro», «Leche 1L» y «leche 1000 ml» son la misma página: leche-1-litro.
 */
import { tokens } from './normalize';
import {
  filterSlug,
  filterTitle,
  hasFilter,
  parseQuery,
  type PresentationFilter,
} from './presentation';
import { SEEDS, type Seed } from './searchSeeds';

export interface SearchKey {
  /** Clave de la página: producto + presentación. */
  slug: string;
  /** Clave del producto sin presentación. */
  baseSlug: string;
  /** Consulta del producto sin presentación. */
  baseQuery: string;
  filter: PresentationFilter;
  /** Producto conocido que coincide exactamente. */
  seed: Seed | null;
  title: string;
}

const NO_FILTER: PresentationFilter = { unit: null, size: null, pack: null };

function singular(token: string): string {
  return token.length > 3 && token.endsWith('s') ? token.slice(0, -1) : token;
}

function keyOf(words: string[]): string {
  return words.map(singular).join(' ');
}

const SEED_BY_KEY = new Map<string, Seed>(SEEDS.map((seed) => [keyOf(tokens(seed.name)), seed]));
const GROCERY_HEADS = new Set(SEEDS.filter((s) => s.grocery).flatMap((s) => tokens(s.name).slice(0, 1).map(singular)));

export function seedSlug(seed: Seed): string {
  return tokens(seed.name).join('-');
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Seed cuyo nombre está contenido en las palabras buscadas; gana el más específico. */
export function closestSeed(words: string[]): Seed | null {
  const have = new Set(words.map(singular));
  let best: Seed | null = null;
  let bestLength = 0;
  for (const seed of SEEDS) {
    const needed = tokens(seed.name).map(singular);
    if (needed.length > bestLength && needed.every((word) => have.has(word))) {
      best = seed;
      bestLength = needed.length;
    }
  }
  return best;
}

export function searchKey(query: string): SearchKey | null {
  const clean = query.trim().replace(/\s+/g, ' ');
  const whole = tokens(clean);
  if (whole.length === 0) return null;

  const parsed = parseQuery(clean);
  // Solo el mercado tiene presentaciones: «poco x6» es un celular, no una paca de seis.
  const grocery = parsed.base.length > 0 && parsed.base.some((word) => GROCERY_HEADS.has(singular(word)));
  const filter = grocery && hasFilter(parsed.filter) ? parsed.filter : NO_FILTER;
  const words = hasFilter(filter) ? parsed.base : whole;

  const seed = SEED_BY_KEY.get(keyOf(words)) ?? null;
  const baseSlug = seed ? seedSlug(seed) : words.join('-');
  const baseQuery = seed ? seed.queries[0] : words.join(' ');
  const suffix = filterSlug(filter);
  const name = seed ? seed.name : capitalize(words.join(' '));

  return {
    slug: suffix ? `${baseSlug}-${suffix}` : baseSlug,
    baseSlug,
    baseQuery,
    filter,
    seed,
    title: filterTitle(name, filter),
  };
}

/** Lo contrario de la URL: «leche-1-litro-x6» vuelve a ser una búsqueda. */
export function slugToQuery(slug: string): string {
  return slug.replace(/-/g, ' ');
}

/**
 * Lo que no se guarda ni se publica: correos, teléfonos, enlaces y textos largos.
 * La base de datos repite esta misma regla.
 */
export function isLoggable(query: string): boolean {
  const clean = query.trim();
  if (clean.length < 3 || clean.length > 60) return false;
  if (!/^[\p{L}\p{N} .,+\-/×]+$/u.test(clean)) return false;
  if (/\d{7,}|(\d[ .\-]?){9,}/.test(clean)) return false;
  if (/https?|www\.|\.com\b/i.test(clean)) return false;
  return /\p{L}{2,}/u.test(clean);
}
