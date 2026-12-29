// Copia a archivos locales los productos que Falabella vende directamente.
// Uso: node scripts/catalogo/sync-falabella.mjs falabella <carpeta-de-salida>
//
// Falabella no tiene API pública: cada página de categoría trae sus productos en __NEXT_DATA__.
// Se recorre el árbol de categorías con el filtro de vendedor y se baja a las subcategorías
// mientras no quepan en una página. No publica códigos de barras: sus productos no se unen con
// los de otras tiendas. Deja los mismos archivos que sync-vtex.mjs.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { TIENDAS_FALABELLA } from './tiendas.mjs';

const CONCURRENCY = 2;
const PAUSE_MS = 700;
const MIN_COVERAGE = 0.995;
const USER_AGENT = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

const [storeId, out] = process.argv.slice(2);
const STORE = TIENDAS_FALABELLA[storeId];
if (!STORE || !out) {
  console.error(`Uso: sync-falabella.mjs <${Object.keys(TIENDAS_FALABELLA).join('|')}> <carpeta>`);
  process.exit(1);
}
mkdirSync(out, { recursive: true });

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
let requests = 0;

// Un bloqueo (403/429) detiene la pasada: insistir solo empeora la situación.
class BlockedError extends Error {}
let blocked = null;

// Como mucho CONCURRENCY peticiones a la vez en todo el recorrido.
let running = 0;
const waiting = [];
async function slot(task) {
  if (running >= CONCURRENCY) await new Promise((resolve) => waiting.push(resolve));
  running++;
  try {
    return await task();
  } finally {
    running--;
    waiting.shift()?.();
  }
}

const getPage = (category, page) => slot(async () => {
  const url = `${STORE.sitio}/falabella-co/category/${category}/x?f.derived.variant.sellerId=${STORE.vendedor}&sortBy=derived.price.search%2Casc&page=${page}`;
  for (let attempt = 1; ; attempt++) {
    if (blocked) throw new BlockedError(blocked);
    requests++;
    try {
      const res = await fetch(url, { headers: { Accept: 'text/html', 'User-Agent': USER_AGENT }, signal: AbortSignal.timeout(40_000) });
      if (res.status === 403 || res.status === 429) throw new BlockedError(`HTTP ${res.status} en ${category}`);
      if (!res.ok) throw new Error(`HTTP ${res.status} en ${category} página ${page}`);
      const json = (await res.text()).match(/<script id="__NEXT_DATA__"[^>]*>(.*?)<\/script>/s)?.[1];
      if (!json) throw new Error(`Página ilegible en ${category} página ${page}`);
      await sleep(PAUSE_MS);
      return JSON.parse(json).props?.pageProps ?? {};
    } catch (err) {
      if (err instanceof BlockedError) blocked = err.message;
      if (blocked || attempt === 3) throw err;
      await sleep(3000 * attempt);
    }
  }
});

const products = new Map();
const categories = new Map(); // sku → ruta de la categoría más profunda donde apareció
const failures = [];
const csvCell = (value) => (value == null ? '' : `"${String(value).replace(/"/g, '""')}"`);

// Mismo criterio que falabellaPrices() en src/lib/providers/falabella.ts: la tarjeta CMR no cuenta.
function prices(entries) {
  let price = null;
  let list = null;
  for (const entry of entries ?? []) {
    const amount = Number(String(entry.price?.[0] ?? '').replace(/\D/g, ''));
    if (!amount) continue;
    if (entry.crossed || entry.type === 'normalPrice') list = Math.max(list ?? 0, amount);
    else if (entry.type !== 'cmrPrice') price = Math.min(price ?? Infinity, amount);
  }
  return [price, price && list > price ? list : null];
}

function keep(results, path, seen) {
  for (const item of results ?? []) {
    const name = String(item.displayName || '').trim();
    const sku = String(item.skuId || item.productId || '');
    // El filtro ya limita el vendedor; los anuncios que se cuelen de otros no entran.
    if (!sku || !name || !/^falabella/i.test(item.sellerId || '')) continue;
    seen.add(sku);
    const [price, list] = prices(item.prices);
    products.set(sku, [
      sku, null, name, item.brand || null, item.sellerId, item.url || STORE.sitio, item.mediaUrls?.[0] ?? null, price, list,
    ].map(csvCell).join(','));
    if ((categories.get(sku)?.split(' > ').length ?? 0) < path.length) categories.set(sku, path.join(' > '));
  }
}

// «f.product.L1_category_paths=cat50623||Electrohogar/CATG27830||Línea blanca» → CATG27830
function children(page) {
  const facet = (page.facets ?? []).find((f) => f.name === 'Categoría');
  return (facet?.values ?? []).flatMap((value) => {
    const ids = [...decodeURIComponent(value.url ?? '').matchAll(/(cat\w+)\|\|/gi)].map((m) => m[1]);
    return ids.length ? [{ id: ids.at(-1), name: value.title }] : [];
  });
}

const visited = new Set();
async function crawl(category, path, parents) {
  if (visited.has(category)) return 0;
  visited.add(category);
  const seen = new Set();
  const levels = [...parents, seen];
  const all = { add: (sku) => levels.forEach((level) => level.add(sku)) };
  let total = 0;
  try {
    const first = await getPage(category, 1);
    total = first.pagination?.count ?? 0;
    keep(first.results, path, all);
    const pages = Math.ceil(total / (first.pagination?.perPage || 48));
    if (pages > 1) {
      const below = children(first).filter((child) => !visited.has(child.id) && !path.includes(child.name));
      if (below.length > 1) await Promise.all(below.map((child) => crawl(child.id, [...path, child.name], levels)));
      // Sin subcategorías, o si algo cuelga directamente de esta.
      if (seen.size < total * MIN_COVERAGE) {
        await Promise.all(Array.from({ length: pages - 1 }, (_, i) =>
          getPage(category, i + 2).then((page) => keep(page.results, path, all)).catch((err) => { failures.push(err.message); })));
      }
    }
  } catch (err) {
    failures.push(err.message);
  }
  if (path.length <= 2) console.log(`${path.join(' > ')}: ${seen.size}/${total} | acumulado ${products.size} | ${requests} peticiones`);
  if (parents.length === 0) roots.push({ nombre: path[0], total, copiados: Math.min(seen.size, total) });
  return total;
}

const started = new Date();
const roots = [];
for (const [id, name] of Object.entries(STORE.categorias)) {
  if (blocked) break;
  await crawl(id, [name], []);
}

writeFileSync(join(out, 'productos.csv'), [...products.values()].map((line) => `${line}\n`).join(''));
writeFileSync(join(out, 'categorias-tienda.csv'), [...categories].map((row) => `${row.map(csvCell).join(',')}\n`).join(''));
const sum = (key) => roots.reduce((acc, root) => acc + root[key], 0);
const summary = {
  tienda: storeId, ciudad: 'bogota', filtro: `vendedor ${STORE.vendedor}`,
  inicio: started.toISOString(), fin: new Date().toISOString(),
  // Un producto puede estar en varias categorías madre: el total las suma todas.
  peticiones: requests, total_tienda: sum('total'), copiados_por_categoria: sum('copiados'),
  productos: products.size, skus: products.size,
  completa: !blocked && failures.length === 0 && sum('total') > 0 && sum('copiados') >= sum('total') * MIN_COVERAGE,
  bloqueo: blocked, fallos: [...new Set(failures)], huecos: [], categorias: roots,
};
writeFileSync(join(out, 'resumen.json'), JSON.stringify(summary, null, 2));
console.log('FIN', JSON.stringify({ ...summary, categorias: roots.length, fallos: summary.fallos.length }));
