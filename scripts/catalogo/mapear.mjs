// Propone a qué sección de TaxCo va cada categoría de una tienda nueva.
// Uso: node scripts/catalogo/mapear.mjs <carpeta> <contenedor>
//
// Requiere la tienda ya cargada con cargar-local.mjs. Usa estas pistas, en orden:
//   arbol:     solo Falabella: TaxCo usa sus mismas categorías, así que se baja nombre por nombre
//   productos: los que ya están ubicados por otra tienda (mismo código de barras)
//   tiendas:   categorías con el mismo nombre en los mapeos ya revisados
//   nombre:    el nombre de la categoría frente al árbol de TaxCo
// Deja taxonomia/mapeo-<tienda>-taxco.csv para revisarlo a mano. No pisa filas ya revisadas.
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { leerCsv, palabras } from './reparto.mjs';
import { TIENDAS } from './tiendas.mjs';

const [dir, container] = process.argv.slice(2);
if (!dir || !container) {
  console.error('Uso: mapear.mjs <carpeta de sync-*.mjs> <contenedor>');
  process.exit(1);
}
const root = join(import.meta.dirname, '..', '..');
const read = (path) => leerCsv(readFileSync(path, 'utf8'));
const { tienda } = JSON.parse(readFileSync(join(dir, 'resumen.json'), 'utf8'));
const { nodes } = JSON.parse(readFileSync(join(root, 'src/data/taxco-tree.json'), 'utf8'));
const all = Object.values(nodes);
const bySlug = new Map(all.map((n) => [n.slugPath, n]));
const rootLevel = Math.min(...all.map((n) => n.level));

const categoryOf = new Map(read(join(dir, 'categorias-tienda.csv')));
const size = new Map();
for (const id of categoryOf.values()) size.set(id, (size.get(id) ?? 0) + 1);

// En VTEX la copia trae el número de la categoría; el nombre está en el árbol de la tienda.
const paths = new Map();
if (TIENDAS[tienda].motor === 'vtex') {
  const { api, sitio } = TIENDAS[tienda];
  const tree = await (await fetch(`${api ?? sitio}/api/catalog_system/pub/category/tree/5`)).json();
  const walk = (list, above) => list.forEach((n) => {
    const path = [...above, n.name.trim()];
    paths.set(String(n.id), path);
    walk(n.children ?? [], path);
  });
  walk(tree, []);
} else {
  for (const id of size.keys()) paths.set(id, id.split(' > '));
}

// Pista 0: TaxCo nació del árbol de Falabella. Las categorías que allá son de primer nivel y aquí
// cuelgan de Belleza se empiezan un nivel más abajo.
const START = {
  Belleza: 'belleza-higiene-y-salud', Salud: 'belleza-higiene-y-salud/salud', 'Cuidado Personal': 'belleza-higiene-y-salud/cuidado-personal',
  'Tecnología para la Belleza': 'belleza-higiene-y-salud/tecnologia-para-la-belleza', 'Suplementación y Nutrición': 'belleza-higiene-y-salud/salud',
};
const sameName = (a, b) => palabras(a).join(' ') === palabras(b).join(' ');
function byTree(path) {
  if (TIENDAS[tienda].motor !== 'falabella') return null;
  let node = START[path[0]] ? bySlug.get(START[path[0]]) : all.find((n) => n.level === rootLevel && sameName(n.name, path[0]));
  if (!node) return null;
  let steps = 1;
  for (const name of path.slice(1)) {
    const next = node.childIds.map((id) => nodes[id]).find((child) => child && sameName(child.name, name));
    if (!next) break;
    node = next;
    steps++;
  }
  // Si no se llegó hasta el final, el nombre de la categoría ayuda a ubicar por título.
  return { slug: node.slugPath, score: steps / path.length, origin: steps === path.length ? 'directo' : 'heredado' };
}

// Pista 1: a qué rama van los productos que otra tienda ya ubicó.
const query = `copy (select o.sku, c.slug from ofertas o join productos p on p.id = o.producto_id join categorias c on c.id = p.categoria_id
  where o.tienda_id = '${tienda}' and exists (select 1 from ofertas x where x.producto_id = p.id and x.tienda_id <> o.tienda_id and x.categoria_id is not null)) to stdout with (format csv)`;
const res = spawnSync('docker', ['exec', container, 'psql', '-U', 'postgres', '-XqAt', '-v', 'ON_ERROR_STOP=1', '-c', query], { encoding: 'utf8', maxBuffer: 1 << 28 });
if (res.status !== 0) throw new Error(res.stderr);
const votes = new Map();
for (const [sku, slug] of leerCsv(res.stdout)) {
  const id = categoryOf.get(sku);
  if (id) votes.set(id, [...(votes.get(id) ?? []), slug]);
}
function byProducts(id) {
  const slugs = votes.get(id) ?? [];
  if (slugs.length < 3) return null;
  const count = new Map();
  for (const slug of slugs) {
    const parts = slug.split('/');
    for (let i = 1; i <= parts.length; i++) {
      const branch = parts.slice(0, i).join('/');
      count.set(branch, (count.get(branch) ?? 0) + 1);
    }
  }
  const [best] = [...count].filter(([slug, n]) => bySlug.has(slug) && n / slugs.length >= 0.7)
    .sort(([a, x], [b, y]) => b.split('/').length - a.split('/').length || y - x);
  return best && { slug: best[0], score: best[1] / slugs.length };
}

// Pista 2: la misma categoría en las tiendas ya mapeadas.
const known = new Map();
for (const file of readdirSync(join(root, 'taxonomia')).filter((f) => /^mapeo-.*-taxco\.csv$/.test(f) && f !== `mapeo-${tienda}-taxco.csv`)) {
  for (const [, path, slug, , origin] of read(join(root, 'taxonomia', file)).slice(1)) {
    if (!slug || origin === 'heredado') continue;
    const key = palabras(path.split(' > ').at(-1)).sort().join(' ');
    if (key) known.set(key, [...(known.get(key) ?? []), { slug, context: new Set(palabras(path)) }]);
  }
}
const overlap = (a, b) => [...a].filter((t) => b.has(t)).length;
function byStores(path) {
  const options = known.get(palabras(path.at(-1)).sort().join(' '));
  if (!options) return null;
  const context = new Set(palabras(path.join(' ')));
  const best = options.map((o) => ({ slug: o.slug, score: overlap(o.context, context) / new Set([...o.context, ...context]).size })).sort((a, b) => b.score - a.score)[0];
  return best.score >= 0.4 ? best : null;
}

// Pista 3: el nombre frente al árbol, con el resto de la ruta como contexto.
const treeWords = all.map((n) => ({ n, name: new Set(palabras(n.name)), context: new Set(palabras(n.breadcrumb.join(' '))) }));
function byName(path) {
  const name = new Set(palabras(path.at(-1)));
  const context = new Set(palabras(path.join(' ')));
  if (!name.size) return null;
  let best = { score: 0 };
  for (const candidate of treeWords) {
    const common = overlap(name, candidate.name);
    if (!common) continue;
    const score = 0.7 * (common / new Set([...name, ...candidate.name]).size) + 0.3 * (overlap(context, candidate.context) / Math.max(1, Math.min(context.size, candidate.context.size)));
    if (score > best.score) best = { slug: candidate.n.slugPath, score };
  }
  return best.score >= 0.6 ? best : null;
}

const file = join(root, 'taxonomia', `mapeo-${tienda}-taxco.csv`);
const reviewed = new Map(!existsSync(file) ? [] : read(file).slice(1).filter((row) => /^(revisado|manual)/.test(row[3])).map((row) => [row[0], row]));
const rows = [];
for (const [id] of [...size].sort((a, b) => (paths.get(a[0]) ?? []).join(' > ').localeCompare((paths.get(b[0]) ?? []).join(' > ')))) {
  if (reviewed.has(id)) {
    rows.push(reviewed.get(id));
    continue;
  }
  const path = paths.get(id) ?? [id];
  const hints = [['arbol', byTree(path)], ['productos', byProducts(id)], ['tiendas', byStores(path)], ['nombre', byName(path)]].filter(([, hint]) => hint);
  const [origin, hint] = hints[0] ?? ['', null];
  rows.push([id, path.join(' > '), hint?.slug ?? '', hint ? 'auto' : 'sin', hint?.origin ?? origin, hint ? hint.score.toFixed(3) : '']);
}
const cell = (value) => (/[",\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value);
writeFileSync(file, [[`${tienda}_id`, `${tienda}_ruta`, 'taxco_slugPath', 'confianza', 'origen', 'score'], ...rows].map((row) => `${row.map(cell).join(',')}\n`).join(''));

const summary = {};
for (const row of rows) summary[row[4] || 'sin'] = (summary[row[4] || 'sin'] ?? 0) + 1;
console.log(JSON.stringify({ tienda, categorias: rows.length, ...summary, productos_sin_mapear: rows.filter((r) => !r[2]).reduce((acc, r) => acc + (size.get(r[0]) ?? 0), 0) }));
