// Copia el catálogo completo de Alkosto o Ktronix a archivos locales.
// Uso: node scripts/catalogo/sync-algolia.mjs <tienda> <carpeta-de-salida>
//
// Su buscador (Algolia) entrega máximo 1.000 productos por consulta, así que la tienda se divide
// por rangos de precio hasta que cada uno quepa. Deja los mismos archivos que sync-vtex.mjs.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { TIENDAS_ALGOLIA } from './tiendas.mjs';

const MAX_HITS = 1000;
const PAUSE_MS = 500;
const MAX_PRICE = 1_000_000_000;
const MIN_COVERAGE = 0.995;
const USER_AGENT = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const FIELDS = [
  'code_string', 'name_text_es', 'brand_string_mv', 'lowestprice_double', 'discountprice_double', 'pricevalue_cop_double',
  'url_es_string', 'img-310wx310h_string', 'instockflag_boolean', 'stocklevelstatus_string', 'visible_boolean',
  'isinstallationservice_boolean', 'hierarchicalcategory_string_mv',
];

const [storeId, out] = process.argv.slice(2);
const STORE = TIENDAS_ALGOLIA[storeId];
if (!STORE || !out) {
  console.error(`Uso: sync-algolia.mjs <${Object.keys(TIENDAS_ALGOLIA).join('|')}> <carpeta>`);
  process.exit(1);
}
mkdirSync(out, { recursive: true });

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
let requests = 0;

// Un bloqueo (403/429) detiene la pasada: insistir solo empeora la situación.
class BlockedError extends Error {}

async function request(url, options = {}) {
  for (let attempt = 1; ; attempt++) {
    requests++;
    try {
      const res = await fetch(url, { ...options, headers: { 'User-Agent': USER_AGENT, ...options.headers }, signal: AbortSignal.timeout(30_000) });
      if (res.status === 403 || res.status === 429) throw new BlockedError(`HTTP ${res.status}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const text = await res.text();
      await sleep(PAUSE_MS);
      return text;
    } catch (err) {
      if (err instanceof BlockedError || attempt === 3) throw err;
      await sleep(2000 * attempt);
    }
  }
}

// Misma lectura que parseAlgoliaConfig() en src/lib/providers/algolia.ts: la página publica la
// configuración de su buscador.
async function readConfig() {
  const html = await request(`${STORE.sitio}/`);
  const appId = html.match(/app(?:lication)?Id["']?\s*[:=]\s*["']([A-Z0-9]{8,12})["']/)?.[1];
  const apiKey = html.match(/apiKey["']?\s*[:=]\s*["']([A-Za-z0-9+/=]{40,})["']/)?.[1];
  const indexes = [...html.matchAll(/indexName["']?\s*[:=]\s*["']([A-Za-z0-9_]{6,})["']/g)].map((m) => m[1]);
  const index = indexes.find((name) => name.includes('PRD')) ?? indexes.at(-1);
  if (!appId || !apiKey || !index) throw new Error('El buscador de la tienda no publicó su configuración');
  return { appId, apiKey, index };
}

let config;
async function search(low, high) {
  const body = await request(`https://${config.appId.toLowerCase()}-dsn.algolia.net/1/indexes/${config.index}/query`, {
    method: 'POST',
    headers: { 'X-Algolia-Application-Id': config.appId, 'X-Algolia-API-Key': config.apiKey, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      query: '', hitsPerPage: MAX_HITS, attributesToHighlight: [], attributesToRetrieve: FIELDS,
      ...(high != null && { numericFilters: [`lowestprice_double>=${low}`, `lowestprice_double<${high}`] }),
    }),
  });
  return JSON.parse(body);
}

const products = new Map();
const categories = new Map(); // sku → categoría más profunda en la tienda
const failures = [];
const gaps = [];

const csvCell = (value) => (value == null ? '' : `"${String(value).replace(/"/g, '""')}"`);

// «Computadores y Tablet > Tabletas y iPads»: el nivel más profundo trae la ruta completa.
const deepest = (levels) => {
  const path = Object.entries(levels ?? {}).sort(([a], [b]) => b.localeCompare(a))[0]?.[1];
  return Array.isArray(path) ? path[0] : path;
};

function keep(hit) {
  const sku = String(hit.code_string || hit.objectID);
  const name = String(hit.name_text_es || '').trim();
  if (!name || hit.isinstallationservice_boolean === true || String(hit.visible_boolean) === 'false') return;
  // Mismo criterio de precio y existencias que parseAlgolia() en src/lib/providers/algolia.ts.
  const price = Number(hit.lowestprice_double ?? hit.discountprice_double ?? hit.pricevalue_cop_double);
  const available = price > 0 && hit.instockflag_boolean !== false && String(hit.stocklevelstatus_string || '').toLowerCase() !== 'outofstock';
  const list = Number(hit.pricevalue_cop_double);
  const url = String(hit.url_es_string || '');
  products.set(sku, [
    sku, /^\d{8,14}$/.test(sku) ? sku : null, name, hit.brand_string_mv?.[0] ?? null, null,
    url.startsWith('http') ? url : `${STORE.sitio}${url}`, hit['img-310wx310h_string'] ?? null,
    available ? price : null, available && list > price ? list : null,
  ].map(csvCell).join(','));
  const category = deepest(hit.hierarchicalcategory_string_mv);
  if (category) categories.set(sku, category);
}

const seen = new Set(); // también cuenta lo que keep() descarta, para comparar con el total
async function crawl(low, high) {
  const page = await search(low, high);
  if (page.nbHits > MAX_HITS && high - low > 1) {
    const middle = Math.min(high - 1, Math.max(low + 1, Math.round(Math.sqrt((low + 1) * (high + 1)))));
    await crawl(low, middle);
    await crawl(middle, high);
    return;
  }
  if (page.nbHits > MAX_HITS) gaps.push({ rango: [low, high], total: page.nbHits, alcanzables: MAX_HITS });
  for (const hit of page.hits) {
    seen.add(hit.objectID);
    keep(hit);
  }
  if (page.nbHits) console.log(`$${low}-$${high}: ${page.nbHits} | acumulado ${seen.size} | ${requests} peticiones`);
}

const started = new Date();
let blocked = null;
let storeTotal = null;
try {
  config = await readConfig();
  storeTotal = (await search()).nbHits;
  console.log(`Total que informa la tienda: ${storeTotal}`);
  await crawl(0, MAX_PRICE);
} catch (err) {
  if (err instanceof BlockedError) blocked = err.message;
  else failures.push(err.message);
}

writeFileSync(join(out, 'productos.csv'), [...products.values()].map((line) => `${line}\n`).join(''));
writeFileSync(join(out, 'categorias-tienda.csv'), [...categories].map((row) => `${row.map(csvCell).join(',')}\n`).join(''));
const summary = {
  // El buscador publica un solo precio, sin ciudad.
  tienda: storeId, ciudad: 'bogota', filtro: null,
  inicio: started.toISOString(), fin: new Date().toISOString(),
  peticiones: requests, total_tienda: storeTotal, productos: seen.size, skus: products.size,
  completa: !blocked && failures.length === 0 && gaps.length === 0 && storeTotal > 0 && seen.size >= storeTotal * MIN_COVERAGE,
  bloqueo: blocked, fallos: failures, huecos: gaps,
};
writeFileSync(join(out, 'resumen.json'), JSON.stringify(summary, null, 2));
console.log('FIN', JSON.stringify(summary));
