// Copia el catálogo completo de una tienda VTEX a archivos locales.
// Uso: node scripts/catalogo/sync-vtex.mjs <tienda> <carpeta-de-salida>
//
// VTEX no deja pasar de _from=2500 por consulta, así que la tienda se divide por rangos de
// precio hasta que cada uno quepa. Por categorías no sirve: en Jumbo se perdían 865
// productos que cuelgan de la categoría madre y en Olímpica un producto está en varias.
// No escribe en ninguna base: deja productos.csv y resumen.json para cargar-local.mjs, y
// categorias-tienda.csv (sku, categoría de la tienda) para repartir.mjs.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { TIENDAS_VTEX } from './tiendas.mjs';

const CITY = { id: 'bogota', postalCode: '11001' };

const PAGE = 50;
const MAX_REACHABLE = 2550; // _from <= 2500, más la última página de 50
const CONCURRENCY = 2;
const PAUSE_MS = 250;
const MAX_PRICE = 1_000_000_000;
// VTEX repite y se salta unos pocos productos entre páginas, con cualquier orden: 0,24 % en Olímpica.
const MIN_COVERAGE = 0.995;
const USER_AGENT = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

const [storeId, out] = process.argv.slice(2);
const STORE = TIENDAS_VTEX[storeId];
if (!STORE || !out) {
  console.error(`Uso: sync-vtex.mjs <${Object.keys(TIENDAS_VTEX).join('|')}> <carpeta>`);
  process.exit(1);
}
mkdirSync(out, { recursive: true });

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
let cookie = '';
let requests = 0;

// Un bloqueo (403/429) detiene la pasada: insistir solo empeora la situación.
class BlockedError extends Error {}

async function get(path) {
  for (let attempt = 1; ; attempt++) {
    requests++;
    try {
      const res = await fetch(`${STORE.api ?? STORE.sitio}${path}`, {
        headers: { Accept: 'application/json', 'User-Agent': USER_AGENT, ...(cookie && { Cookie: cookie }) },
        signal: AbortSignal.timeout(30_000),
      });
      if (res.status === 403 || res.status === 429) throw new BlockedError(`HTTP ${res.status} en ${path}`);
      if (!res.ok) throw new Error(`HTTP ${res.status} en ${path}`);
      const body = await res.json();
      await sleep(PAUSE_MS);
      return { body, total: Number((res.headers.get('resources') || '').split('/')[1]) };
    } catch (err) {
      if (err instanceof BlockedError || attempt === 3) throw err;
      await sleep(2000 * attempt);
    }
  }
}

async function setRegion() {
  const { body } = await get(`/api/checkout/pub/regions?country=COL&postalCode=${CITY.postalCode}`);
  const regionId = body?.[0]?.id;
  if (!regionId) throw new Error(`Sin región para ${CITY.id}`);
  const segment = {
    campaigns: null, channel: '1', priceTables: null, regionId,
    utm_campaign: null, utm_source: null, utmi_campaign: null,
    currencyCode: 'COP', currencySymbol: '$', countryCode: 'COL', cultureInfo: 'es-CO', channelPrivacy: 'public',
  };
  cookie = `vtex_segment=${Buffer.from(JSON.stringify(segment)).toString('base64')}`;
}

// productId → filas del CSV. No se guarda la respuesta entera: la de Olímpica agotó 4 GB.
const products = new Map();
const categories = new Map(); // sku → categoría principal en la tienda
const failures = [];
const failedPages = [];
const gaps = [];

const scope = STORE.filtro ? `fq=${STORE.filtro}&` : '';
const searchPath = (filter, from) =>
  `/api/catalog_system/pub/products/search?${scope}${filter}&O=OrderByNameASC&_from=${from}&_to=${from + PAGE - 1}`;

const keep = (page) => {
  for (const product of page) {
    products.set(String(product.productId), rows(product));
    for (const item of product.items || []) categories.set(item.itemId, product.categoryId);
  }
};

async function pageThrough(filter, total) {
  const pending = [];
  for (let from = PAGE; from < Math.min(total, MAX_REACHABLE); from += PAGE) pending.push(from);
  const worker = async () => {
    while (pending.length) {
      const from = pending.shift();
      try {
        keep((await get(searchPath(filter, from))).body);
      } catch (err) {
        if (err instanceof BlockedError) throw err;
        failedPages.push(searchPath(filter, from));
      }
    }
  };
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));
}

// Los rangos comparten el borde para no perder precios con decimales; el Map quita repetidos.
async function crawl(low, high) {
  const filter = `fq=P:[${low}%20TO%20${high}]`;
  let first;
  try {
    first = await get(searchPath(filter, 0));
  } catch (err) {
    // Carulla responde 500 en rangos grandes sin caché: más pequeños sí los entrega.
    if (err instanceof BlockedError || high - low <= 1) throw err;
    return split(low, high);
  }
  if (!first.total) return;
  keep(first.body);

  if (first.total <= MAX_REACHABLE) {
    await pageThrough(filter, first.total);
    console.log(`$${low}-$${high}: ${first.total} | acumulado ${products.size} | ${requests} peticiones | ${Math.round(process.memoryUsage().heapUsed / 1e6)} MB`);
    return;
  }
  if (high - low <= 1) {
    await pageThrough(filter, first.total);
    gaps.push({ rango: [low, high], total: first.total, alcanzables: MAX_REACHABLE });
    return;
  }
  await split(low, high);
}

// Media geométrica: hay muchos más productos baratos que caros.
async function split(low, high) {
  const middle = Math.min(high - 1, Math.max(low + 1, Math.round(Math.sqrt((low + 1) * (high + 1)))));
  await crawl(low, middle);
  await crawl(middle, high);
}

const csvCell = (value) => (value == null ? '' : `"${String(value).replace(/"/g, '""')}"`);

function cleanEan(value) {
  const digits = String(value ?? '').replace(/\D/g, '');
  return digits.length >= 8 && digits.length <= 14 && new Set(digits).size > 1 ? digits : null;
}

// Mismo criterio que sellerPrice() en src/lib/providers/vtex.ts.
function cheapest(item) {
  let best = null;
  for (const seller of item.sellers || []) {
    const offer = seller.commertialOffer || {};
    const price = Number(offer.Price || 0);
    if (!(price > 0) || offer.IsAvailable === false) continue;
    if (offer.AvailableQuantity <= 0 && offer.IsAvailable !== true) continue;
    if (!best || price < best.price) {
      best = { price, list: Number(offer.ListPrice) > price ? Number(offer.ListPrice) : null, seller: seller.sellerId };
    }
  }
  return best;
}

function rows(product) {
  return (product.items || []).map((item) => {
    const best = cheapest(item);
    const name = product.items.length > 1 ? item.nameComplete || product.productName : product.productName;
    return [
      item.itemId, cleanEan(item.ean), String(name || '').trim(), product.brand,
      best?.seller, `${STORE.sitio}/${product.linkText}/p`, item.images?.[0]?.imageUrl,
      best?.price, best?.list,
    ].map(csvCell).join(',');
  });
}

const started = new Date();
let blocked = null;
let storeTotal = null;
try {
  await setRegion();
  storeTotal = (await get(searchPath(STORE.soloConPrecio ? `fq=P:[1%20TO%20${MAX_PRICE}]` : 'ft=', 0))).total;
  console.log(`Total que informa la tienda: ${storeTotal}`);
  await crawl(STORE.soloConPrecio ? 1 : 0, MAX_PRICE);
  // La tienda a veces responde 500 en una página y minutos después la entrega bien.
  for (const path of failedPages) {
    try {
      keep((await get(path)).body);
    } catch (err) {
      if (err instanceof BlockedError) throw err;
      failures.push(err.message);
    }
  }
} catch (err) {
  if (err instanceof BlockedError) blocked = err.message;
  else failures.push(err.message);
}

const lines = [...products.values()].flat();
writeFileSync(join(out, 'productos.csv'), lines.map((line) => `${line}\n`).join(''));
writeFileSync(join(out, 'categorias-tienda.csv'), [...categories].map((row) => `${row.map(csvCell).join(',')}\n`).join(''));
const summary = {
  tienda: storeId, ciudad: CITY.id, filtro: STORE.filtro ?? null,
  inicio: started.toISOString(), fin: new Date().toISOString(),
  peticiones: requests, total_tienda: storeTotal,
  productos: products.size, skus: lines.length,
  // Solo una pasada completa autoriza a marcar como inactivo lo que no apareció.
  completa: !blocked && failures.length === 0 && gaps.length === 0 && products.size >= storeTotal * MIN_COVERAGE,
  bloqueo: blocked, fallos: failures, huecos: gaps,
};
writeFileSync(join(out, 'resumen.json'), JSON.stringify(summary, null, 2));
console.log('FIN', JSON.stringify({ ...summary, fallos: failures.length }));
