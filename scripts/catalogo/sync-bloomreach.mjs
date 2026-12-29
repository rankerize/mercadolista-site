// Copia el catálogo de PriceSmart (buscador Bloomreach) a archivos locales.
// Uso: node scripts/catalogo/sync-bloomreach.mjs <tienda> <carpeta-de-salida>
//
// Primero recorre la tienda entera y luego cada categoría, para saber dónde va cada producto.
// Deja los mismos archivos que sync-vtex.mjs.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { TIENDAS_BLOOMREACH } from './tiendas.mjs';

const PAGE = 200;
const PAUSE_MS = 500;
const MIN_COVERAGE = 0.995;
const SEARCH_URL = 'https://core.dxpapi.com/api/v1/core/';
const USER_AGENT = 'MercadoLista/1.0 (+https://mercadolista.com)';
// Mismas reglas de medida que src/lib/providers/pricesmart.ts.
const PACK_RE = /(\d{1,3})\s*Unidades\s*\/?\s*(\d+(?:[.,]\d+)?)\s*(kg|grs|gr|g|litros|litro|lt|l|ml)\b/i;
const MEASURE_RE = /\d\s*(kg|grs|gr|g|litros|litro|lt|l|ml|unidades|und)\b/i;

const [storeId, out] = process.argv.slice(2);
const STORE = TIENDAS_BLOOMREACH[storeId];
if (!STORE || !out) {
  console.error(`Uso: sync-bloomreach.mjs <${Object.keys(TIENDAS_BLOOMREACH).join('|')}> <carpeta>`);
  process.exit(1);
}
mkdirSync(out, { recursive: true });

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
let requests = 0;

// Un bloqueo (403/429) detiene la pasada: insistir solo empeora la situación.
class BlockedError extends Error {}

async function search(type, q, start) {
  const club = STORE.club;
  const params = new URLSearchParams({
    ...STORE.buscador, view_id: 'CO', request_type: 'search', search_type: type, q,
    rows: String(PAGE), start: String(start), url: 'https://mercadolista.com',
    _br_uid_2: 'uid=0:v=12.0:ts=0:hc=1', request_id: String(Date.now()),
    fl: ['pid', 'title', 'brand', 'slug', 'thumb_image', 'fractionDigits', 'sold_by_weight_CO',
      `price_CO_${club}`, `sign_price_CO_${club}`, `inventory_CO_${club}`, `original_price_without_saving_CO_${club}`].join(','),
  });
  for (let attempt = 1; ; attempt++) {
    requests++;
    try {
      const res = await fetch(`${SEARCH_URL}?${params}`, { headers: { Accept: 'application/json', 'User-Agent': USER_AGENT }, signal: AbortSignal.timeout(30_000) });
      if (res.status === 403 || res.status === 429) throw new BlockedError(`HTTP ${res.status}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const body = await res.json();
      await sleep(PAUSE_MS);
      return body;
    } catch (err) {
      if (err instanceof BlockedError || attempt === 3) throw err;
      await sleep(2000 * attempt);
    }
  }
}

/** Todas las páginas de una consulta; devuelve el primer cuerpo para leer las facetas. */
async function every(type, q, onDoc) {
  const first = await search(type, q, 0);
  let page = first;
  for (let start = 0; ;) {
    const docs = page.response?.docs ?? [];
    docs.forEach(onDoc);
    start += PAGE;
    if (!docs.length || start >= page.response.numFound) return first;
    page = await search(type, q, start);
  }
}

const products = new Map();
const categories = new Map(); // sku → categoría más profunda en la tienda
const failures = [];
const seen = new Set();

const csvCell = (value) => (value == null ? '' : `"${String(value).replace(/"/g, '""')}"`);

function keep(doc) {
  const sku = String(doc.pid ?? '');
  const title = String(doc.title ?? '').trim();
  if (!sku || !title) return;
  seen.add(sku);
  const club = STORE.club;
  const scale = 10 ** Number(doc.fractionDigits ?? 2); // los precios vienen en centavos
  const price = Number(doc[`price_CO_${club}`]) / scale;
  if (!(price > 0) || !doc.slug) return; // no se vende en este club
  const available = doc[`inventory_CO_${club}`] === 'in stock';
  let name = title.replace(PACK_RE, (_, n, size, unit) => `${n}x${size} ${unit}`).replace(/\s+/g, ' ').trim();
  const perKilo = Number(doc[`sign_price_CO_${club}`]) / scale;
  if (doc.sold_by_weight_CO === 'true' && perKilo > 0 && !MEASURE_RE.test(name)) name += ` ${Math.round((price / perKilo) * 1000)} g`;
  const before = Number(doc[`original_price_without_saving_CO_${club}`]); // este viene en pesos
  products.set(sku, [
    sku, null, name, doc.brand ?? null, null,
    `${STORE.sitio}/es-co/producto/${encodeURIComponent(doc.slug)}/${encodeURIComponent(sku)}`, doc.thumb_image ?? null,
    available ? price : null, available && before > price ? before : null,
  ].map(csvCell).join(','));
}

const started = new Date();
let blocked = null;
let storeTotal = null;
try {
  const all = await every('keyword', '*', keep);
  storeTotal = all.response.numFound;
  console.log(`Total que informa la tienda: ${storeTotal}`);
  const tree = all.facet_counts?.facet_fields?.category ?? [];
  if (!tree.length) throw new Error('El buscador no publicó las categorías');
  const byId = new Map(tree.map((c) => [c.cat_id, c]));
  const path = (c) => (c ? [...(c.parent ? path(byId.get(c.parent)) : []), c.cat_name.trim()] : []);
  // De lo general a lo específico: la más profunda queda de última.
  for (const category of [...tree].sort((a, b) => path(a).length - path(b).length)) {
    const route = path(category).join(' > ');
    await every('category', category.cat_id, (doc) => categories.set(String(doc.pid), route));
  }
  console.log(`${tree.length} categorías | ${requests} peticiones`);
} catch (err) {
  if (err instanceof BlockedError) blocked = err.message;
  else failures.push(err.message);
}

writeFileSync(join(out, 'productos.csv'), [...products.values()].map((line) => `${line}\n`).join(''));
writeFileSync(join(out, 'categorias-tienda.csv'), [...categories].map((row) => `${row.map(csvCell).join(',')}\n`).join(''));
const summary = {
  // Solo se copia el club que abastece Bogotá.
  tienda: storeId, ciudad: 'bogota', filtro: `club ${STORE.club}`,
  inicio: started.toISOString(), fin: new Date().toISOString(),
  peticiones: requests, total_tienda: storeTotal, productos: seen.size, skus: products.size,
  completa: !blocked && failures.length === 0 && storeTotal > 0 && seen.size >= storeTotal * MIN_COVERAGE,
  bloqueo: blocked, fallos: failures, huecos: [],
};
writeFileSync(join(out, 'resumen.json'), JSON.stringify(summary, null, 2));
console.log('FIN', JSON.stringify(summary));
