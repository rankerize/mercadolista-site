/**
 * Actualización diaria de las búsquedas guardadas. Se ejecuta en un contenedor sin claves:
 * recibe por stdin lo que la gente buscó y escribe en stdout una fila JSON por página.
 */
import { searchStores } from '../../src/lib/providers';
import { findCity } from '../../src/lib/cities';
import { searchKey, seedSlug } from '../../src/lib/searchKeys';
import { SEEDS, type Seed } from '../../src/lib/searchSeeds';
import { buildRow, mergeOutcomes, type Target } from '../../src/lib/searchSnapshot';
import { getAllCollections } from '../../src/lib/collectionTaxonomy';
import { alternatesFor } from '../../src/lib/categorySynonyms';

interface Logged {
  slug: string;
  query: string;
  city: string;
  kind: 'busqueda' | 'categoria';
  promoted: boolean;
}

const LIMIT_PER_STORE = 50;
const MAX_TARGETS = Number(process.env.MAX_TARGETS) || 600;
const CONCURRENCY = Number(process.env.CONCURRENCY) || 3;
const PAUSE_MS = Number(process.env.PAUSE_MS ?? 400);
/** Con las tiendas caídas no se insiste. */
const MAX_FAILURES_IN_A_ROW = 20;

const SEED_BY_SLUG = new Map<string, Seed>(SEEDS.map((seed) => [seedSlug(seed), seed]));

/** Consulta de cada página de categoría, según la clave con la que se guarda. */
const CATEGORY_BY_SLUG = new Map<string, string>();
for (const node of getAllCollections()) {
  const slug = node.query ? searchKey(node.query)?.slug : undefined;
  if (slug && !CATEGORY_BY_SLUG.has(slug)) CATEGORY_BY_SLUG.set(slug, node.query);
}

/** Si la fila también la lee una categoría, se consultan sus sinónimos y se guarda lo que ella acepta. */
function withCategory(target: Target): Target {
  const category = target.seed ? undefined : CATEGORY_BY_SLUG.get(target.slug);
  if (!category) return target;
  return { ...target, category, queries: [...target.queries, ...alternatesFor(category)] };
}

export function buildTargets(logged: Logged[], max = MAX_TARGETS): Target[] {
  const targets = new Map<string, Target>();
  const add = (target: Target) => {
    const id = `${target.city}:${target.slug}`;
    if (!targets.has(id) && targets.size < max) targets.set(id, withCategory(target));
  };
  const fromSeed = (seed: Seed, city: string): Target => ({
    slug: seedSlug(seed), city, title: seed.name, queries: seed.queries, origin: 'catalogo', seed,
  });

  // 1. Lo de siempre, en la ciudad principal.
  for (const seed of SEEDS) add(fromSeed(seed, 'bogota'));

  // 2. Lo que la gente buscó, en la ciudad donde lo buscó.
  for (const item of logged) {
    const seed = SEED_BY_SLUG.get(item.slug);
    if (seed) {
      add(fromSeed(seed, item.city));
      continue;
    }
    const key = searchKey(item.query);
    if (!key) continue;
    add({
      slug: item.slug,
      city: item.city,
      title: key.title,
      queries: [item.query],
      origin: item.kind,
      seed: null,
      promoted: item.promoted,
    });
  }

  // 3. Las categorías de los dos primeros niveles; las demás entran cuando alguien las visita.
  for (const node of getAllCollections().filter((n) => n.level <= 2 && n.query).sort((a, b) => a.level - b.level)) {
    const key = searchKey(node.query);
    if (!key) continue;
    add({
      slug: key.slug, city: 'bogota', title: node.name, queries: [node.query],
      origin: 'categoria', seed: null,
    });
  }

  return [...targets.values()];
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function readStdin(): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const chunk of process.stdin) chunks.push(chunk as Buffer);
  return Buffer.concat(chunks).toString('utf8');
}

async function main() {
  const input = JSON.parse((await readStdin()).trim() || '{}') as { logged?: Logged[] };
  const only = Number(process.env.ONLY) || 0;
  let targets = buildTargets(input.logged ?? []);
  if (only) targets = targets.slice(0, only);

  const started = Date.now();
  const storeErrors: Record<string, number> = {};
  let written = 0;
  let skipped = 0;
  let failuresInARow = 0;
  let next = 0;

  async function worker() {
    while (next < targets.length && failuresInARow < MAX_FAILURES_IN_A_ROW) {
      const target = targets[next++];
      try {
        const city = findCity(target.city);
        const groups = [];
        for (const query of target.queries) {
          groups.push(await searchStores(query, city, LIMIT_PER_STORE));
          await sleep(PAUSE_MS);
        }
        const outcomes = mergeOutcomes(groups);
        for (const outcome of outcomes) {
          if (outcome.error) storeErrors[outcome.store_id] = (storeErrors[outcome.store_id] || 0) + 1;
        }
        const row = buildRow(target, outcomes);
        if (row) {
          process.stdout.write(`${JSON.stringify(row)}\n`);
          written++;
          failuresInARow = 0;
        } else {
          skipped++;
          failuresInARow = outcomes.filter((o) => !o.error).length < 5 ? failuresInARow + 1 : 0;
        }
      } catch (error) {
        skipped++;
        failuresInARow++;
        console.error(`error | ${target.city} | ${target.slug} | ${String(error).slice(0, 120)}`);
      }
      if ((written + skipped) % 50 === 0) console.error(`avance: ${written + skipped} de ${targets.length}`);
    }
  }

  await Promise.all(Array.from({ length: CONCURRENCY }, worker));

  const seconds = Math.round((Date.now() - started) / 1000);
  console.error(
    `resumen: ${targets.length} objetivos | ${written} guardables | ${skipped} sin resultado confiable | ` +
      `${seconds} s | errores por tienda ${JSON.stringify(storeErrors)}`,
  );
  if (failuresInARow >= MAX_FAILURES_IN_A_ROW) {
    console.error('Las tiendas no están respondiendo: se detiene la pasada.');
    process.exitCode = 2;
  }
}

// Las pruebas importan buildTargets sin ejecutar la pasada.
if (process.env.VITEST === undefined) {
  main().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}
