/**
 * Presentaciones de producto (tamaño y paquete), tanto en los nombres de las tiendas
 * como en lo que escribe la gente: «leche de 1 litro», «paca de 6», «six pack»,
 * «libra de arroz», «huevos x30».
 */
import { stripAccents, tokens } from './normalize';

export type Unit = 'ml' | 'g';

export interface Presentation {
  unit: Unit | null;
  /** Contenido de UNA unidad, en ml o g. */
  size: number | null;
  /** Unidades que trae el paquete. 1 = suelto. */
  count: number;
  /** Se anuncia como paca o multipack sin decir cuántas trae. */
  multi: boolean;
  /** Combo o promoción con otro producto: no sirve para comparar presentaciones. */
  combo: boolean;
}

export interface PresentationFilter {
  unit: Unit | null;
  size: number | null;
  /** null = sin pedir paquete; 0 = cualquier paca; 2 o más = paquete exacto. */
  pack: number | null;
}

const SIZE_UNITS: Record<string, [Unit, number]> = {
  ml: ['ml', 1], cc: ['ml', 1], mililitro: ['ml', 1], mililitros: ['ml', 1],
  l: ['ml', 1000], lt: ['ml', 1000], lts: ['ml', 1000], litro: ['ml', 1000], litros: ['ml', 1000],
  g: ['g', 1], gr: ['g', 1], grs: ['g', 1], gramo: ['g', 1], gramos: ['g', 1],
  kg: ['g', 1000], kilo: ['g', 1000], kilos: ['g', 1000], kilogramos: ['g', 1000],
  lb: ['g', 500], libra: ['g', 500], libras: ['g', 500],
};

const UNIT_WORDS = 'mililitros|mililitro|ml|cc|litros|litro|lts|lt|l|kilogramos|kilos|kilo|kg|gramos|gramo|grs|gr|g|libras|libra|lb';
const NUMBER = '\\d+(?:[.,]\\d+)?';
const SIZE_SOURCE = `(?<![\\d.,])(${NUMBER})\\s*(${UNIT_WORDS})(?![a-z])`;
const COUNT_WORDS = 'unidades|unidad|unids|unid|unds|und|uds|un|rollos|rollo|roll|huevos|latas|botellas|bolsas|sobres';

function toNumber(raw: string): number {
  // «1.100» es mil cien; «2.5» y «1,5» son decimales.
  if (/^\d{1,2}[.,]\d{3}$/.test(raw)) return Number(raw.replace(/[.,]/, ''));
  return Number(raw.replace(',', '.'));
}

function sizesIn(text: string): { unit: Unit; size: number }[] {
  const found: { unit: Unit; size: number }[] = [];
  for (const match of text.matchAll(new RegExp(SIZE_SOURCE, 'g'))) {
    const [unit, factor] = SIZE_UNITS[match[2]];
    const size = Math.round(toNumber(match[1]) * factor);
    if (size > 0) found.push({ unit, size });
  }
  return found;
}

function countIn(full: string, rest: string): number | null {
  // «6 x 900 ml», «10 x2.5kg»
  const prefix = new RegExp(`(?<![\\d.,a-z])(\\d{1,2})\\s*[x×]\\s*(?=${NUMBER}\\s*(?:${UNIT_WORDS})(?![a-z]))`).exec(full);
  if (prefix) return Number(prefix[1]);

  const patterns: [RegExp, number | null][] = [
    [/\bsix[\s-]*pack\b/, 6],
    [/\bfour[\s-]*pack\b/, 4],
    [/\btri[\s-]*pack\b/, 3],
    [/\bduo[\s-]*pack\b/, 2],
    [/\bmedia docena\b/, 6],
    [/\bdocena\b/, 12],
    [new RegExp(`(?<![\\d.,])(\\d{1,3})\\s*(?:${COUNT_WORDS})(?![a-z])`), null],
    [/\b(?:pack|paca|paquete)\s*(?:de|x)?\s*(\d{1,3})(?![\d.,])/, null],
    [/(?<![\d.,])(\d{1,2})[\s-]*pack\b/, null],
    [/(?<![a-z0-9])[x×]\s*(\d{1,3})(?![\d.,])(?!\s*(?:metros|mts|mt|m|cm|mm)(?![a-z]))/, null],
    [/\b(?:cubeta|panal de huevos?)\b/, 30],
  ];
  for (const [pattern, fixed] of patterns) {
    const match = pattern.exec(rest);
    if (!match) continue;
    const count = fixed ?? Number(match[1]);
    if (count >= 1 && count <= 500) return count;
  }
  return null;
}

/** Lee el tamaño y el paquete del nombre que publica una tienda. */
export function parseName(name: string): Presentation {
  const full = stripAccents(name).toLowerCase();
  const inside = [...full.matchAll(/\(([^)]*)\)/g)].map((m) => m[1]).join(' ');
  const outside = full.replace(/\([^)]*\)/g, ' ');

  const strip = (text: string) => text.replace(new RegExp(SIZE_SOURCE, 'g'), ' ');
  const found = countIn(full, `${strip(outside)} ${strip(inside)}`);
  const count = found ?? 1;

  const main = sizesIn(outside)[0];
  const fallback = sizesIn(inside)[0];
  let unit = main?.unit ?? fallback?.unit ?? null;
  let size = main?.size ?? fallback?.size ?? null;

  // Éxito pone el total entre paréntesis: «SIXPACK (1980 ml)» son 6 de 330 ml.
  if (!main && size && count >= 2 && size > 1000 && size / count >= 100) {
    size = Math.round(size / count);
  }

  const multi = found === null && /\b(paca|multipack|pack)\b/.test(full);
  const combo = /\bcombo\b|\+|\blleve\b|\bpague\b|\bgratis\b|\bobsequio\b/.test(full);
  if (size === null) unit = null;

  return { unit, size, count, multi, combo };
}

/** Separa lo que escribe la gente en producto («leche») y presentación pedida. */
export function parseQuery(query: string): { base: string[]; filter: PresentationFilter } {
  let text = stripAccents(query).toLowerCase().replace(/\s+/g, ' ').trim();

  text = text
    .replace(/\bmedio litro\b/g, '500 ml')
    .replace(/\bmedia libra\b/g, '250 g')
    .replace(/\bmedio kilo\b/g, '500 g')
    .replace(/\b(?:un|una) (litro|libra|kilo)\b/g, '1 $1')
    .replace(/(?<![\d.,]\s?)\b(litro|libra|kilo)\b/g, '1 $1');

  const sizes = sizesIn(text);
  const size = sizes[0] ?? null;

  let rest = text;
  let pack: number | null = null;
  const withoutSizes = text.replace(new RegExp(SIZE_SOURCE, 'g'), ' ');
  const count = countIn(text, withoutSizes);
  if (count !== null && count >= 2) pack = count;

  rest = rest
    .replace(new RegExp(`(?<![\\d.,a-z])\\d{1,2}\\s*[x×]\\s*(?=${NUMBER}\\s*(?:${UNIT_WORDS})(?![a-z]))`, 'g'), ' ')
    .replace(new RegExp(SIZE_SOURCE, 'g'), ' ');

  if (pack !== null) {
    rest = rest
      .replace(/\b(six|four|tri|duo)[\s-]*pack\b/g, ' ')
      .replace(/\b(media docena|docena|cubeta|panal)\b/g, ' ')
      // «30 huevos»: el número es el paquete, pero «huevos» sigue siendo el producto.
      .replace(/(?<![\d.,])\d{1,3}\s*huevos\b/g, ' huevos ')
      .replace(new RegExp(`(?<![\\d.,])\\d{1,3}\\s*(?:${COUNT_WORDS}|pack)(?![a-z])`, 'g'), ' ')
      .replace(/\b(?:pack|paca|paquete|caja)\s*(?:de|x)?\s*\d{1,3}\b/g, ' ')
      .replace(/(?<![a-z0-9])[x×]\s*\d{1,3}\b/g, ' ')
      .replace(/\b(pack|paca|paquete|multipack)\b/g, ' ');
  } else if (/\b(paca|multipack|pack)\b/.test(rest)) {
    pack = 0;
    rest = rest.replace(/\b(pack|paca|multipack)\b/g, ' ');
  }

  return {
    base: tokens(rest),
    filter: { unit: size?.unit ?? null, size: size?.size ?? null, pack },
  };
}

export function hasFilter(filter: PresentationFilter): boolean {
  return filter.size !== null || filter.pack !== null;
}

export function matchesFilter(presentation: Presentation, filter: PresentationFilter): boolean {
  if (presentation.combo) return false;

  if (filter.size !== null) {
    if (presentation.unit !== filter.unit || presentation.size === null) return false;
    if (Math.abs(presentation.size - filter.size) > filter.size * 0.03) return false;
  }

  if (filter.pack === null) {
    // «leche 1 litro» es la unidad suelta, no la paca de seis litros.
    return filter.size === null || (presentation.count === 1 && !presentation.multi);
  }
  if (filter.pack === 0) return presentation.count >= 2 || presentation.multi;
  return presentation.count === filter.pack;
}

function number(value: number): string {
  return String(value).replace('.', ',');
}

export function sizeLabel(unit: Unit, size: number): string {
  if (unit === 'ml') {
    if (size === 1000) return '1 litro';
    if (size > 1000 && size % 500 === 0) return `${number(size / 1000)} litros`;
    return `${size} ml`;
  }
  if (size === 500) return '500 g (libra)';
  if (size >= 1000 && size % 500 === 0) return `${number(size / 1000)} kg`;
  return `${size} g`;
}

export function packLabel(pack: number): string {
  if (pack === 0) return 'en paca';
  if (pack === 6) return 'six pack (x6)';
  return `x${pack}`;
}

export function filterTitle(baseName: string, filter: PresentationFilter): string {
  const parts = [baseName];
  if (filter.size !== null && filter.unit) parts.push(sizeLabel(filter.unit, filter.size));
  if (filter.pack !== null) parts.push(packLabel(filter.pack));
  return parts.join(' ');
}

/** Parte de la URL para una presentación, sin decimales: «1-litro», «1100-ml», «x6». */
export function filterSlug(filter: PresentationFilter): string {
  const parts: string[] = [];
  if (filter.size !== null && filter.unit === 'ml') {
    if (filter.size === 1000) parts.push('1-litro');
    else if (filter.size % 1000 === 0) parts.push(`${filter.size / 1000}-litros`);
    else parts.push(`${filter.size}-ml`);
  } else if (filter.size !== null) {
    parts.push(filter.size % 1000 === 0 ? `${filter.size / 1000}-kg` : `${filter.size}-g`);
  }
  if (filter.pack !== null) parts.push(filter.pack === 0 ? 'paca' : `x${filter.pack}`);
  return parts.join('-');
}
