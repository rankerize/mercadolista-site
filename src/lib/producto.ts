// Página de producto: un código de barras buscado en todas las tiendas que lo publican.
// Falabella no publica el código, así que no entra. Ver docs/funciones/pagina-de-producto.md
import { claveEan } from './homePrecios';
import type { City } from './types';
import { ALGOLIA, algoliaEn, articulosVtex, limpiarNombre, VTEX, vtexEn, type Articulo } from './tiendasHome';
import { parseAlgolia, queryAlgolia } from './providers/algolia';
import { vtexHeaders } from './providers/vtex';

export interface PrecioProducto {
  tienda: string;
  nombre: string;
  precio: number;
  url: string;
  /** Quien lo vende, si no es la propia tienda. */
  vendedor: string | null;
}
export interface Producto {
  ean: string;
  nombre: string;
  marca: string | null;
  imagenes: string[];
  ficha: { tienda: string; datos: [string, string][] } | null;
  seccion: string | null;
  /** Producto de mercado: el precio por kilo o litro sirve. En una olla de 6 litros, no. */
  mercado: boolean;
  /** De menor a mayor; primero lo que vende la propia tienda. */
  precios: PrecioProducto[];
  agotadas: string[];
  /** Tiendas que no respondieron: no se puede decir que ahí no esté más barato. */
  fallaron: string[];
  similares: { tienda: string; productos: Articulo[] } | null;
  medido_en: string;
}

/** Lo que una tienda dice de un producto. `precio` null: lo publica, pero está agotado. */
export interface EnUnaTienda {
  tienda: string;
  nombreTienda: string;
  nombre: string;
  marca: string | null;
  imagenes: string[];
  datos: [string, string][];
  seccion: string | null;
  mercado: boolean;
  categoria: string | null;
  precio: number | null;
  url: string;
  vendedor: string | null;
}

type Vtex = (typeof VTEX)[number];
type Algolia = (typeof ALGOLIA)[number];

// Campos internos de las tiendas, que no le dicen nada a quien compra.
const INTERNO = /_|^(referencia|iva|prime|vendido por|factor neto|ump |unidad de medida|productdata|skudata|condicion|cupones|ean$|sellerid|marca$|pack-unitario|modelo$)/i;

export function fichaTecnica(product: any): [string, string][] {
  const datos: [string, string][] = [];
  for (const campo of product?.allSpecifications ?? []) {
    const valor = (Array.isArray(product[campo]) ? product[campo] : []).map((v: unknown) => String(v).trim()).join(', ');
    if (INTERNO.test(campo) || !/[\p{L}\d]/u.test(valor) || valor.length > 160 || /[<{]|^(desactivado|n\/?a|no aplica|otro)$/i.test(valor)) continue;
    datos.push([String(campo).trim(), valor.replace(/^Si$/, 'Sí')]);
  }
  return datos.slice(0, 16);
}

const grande = (url: string) => url.replace(/\/ids\/(\d+)(-\d+-\d+)?/, '/ids/$1-800-800');

export function leerVtex(payload: unknown, store: Pick<Vtex, 'id' | 'name' | 'site'>, ean: string): EnUnaTienda | null {
  if (!Array.isArray(payload)) return null;
  let mejor: EnUnaTienda | null = null;
  // Primero lo disponible, después lo que vende la propia tienda y al final el precio.
  const orden = (o: EnUnaTienda) => [Number(o.precio === null), Number(!!o.vendedor), o.precio ?? 0];
  const gana = (a: EnUnaTienda, b: EnUnaTienda | null) => {
    if (!b) return true;
    const [x, y] = [orden(a), orden(b)];
    const i = x.findIndex((v, k) => v !== y[k]);
    return i >= 0 && x[i] < y[i];
  };
  for (const product of payload) {
    for (const item of product?.items ?? []) {
      if (claveEan(item?.ean) !== ean || !product.linkText) continue;
      const base = {
        tienda: store.id,
        nombreTienda: store.name,
        nombre: limpiarNombre(String(product.productName ?? '')),
        marca: product.brand ? String(product.brand) : null,
        imagenes: (item.images ?? []).map((i: any) => i?.imageUrl).filter(Boolean).map(grande).slice(0, 8),
        datos: fichaTecnica(product),
        seccion: String(product.categories?.[0] ?? '').split('/').filter(Boolean).at(-1) ?? null,
        mercado: /^\/(super)?mercado\//i.test(String(product.categories?.[0] ?? '')),
        categoria: String(product.categoriesIds?.[0] ?? '') || null,
        url: `${store.site}/${product.linkText}/p`,
      };
      const ofertas: EnUnaTienda[] = (item.sellers ?? [])
        .filter((s: any) => s?.commertialOffer?.Price > 0 && s.commertialOffer.AvailableQuantity > 0)
        .map((s: any) => ({ ...base, precio: s.commertialOffer.Price, vendedor: s.sellerId === '1' ? null : String(s.sellerName || 'otro vendedor') }));
      for (const o of ofertas.length ? ofertas : [{ ...base, precio: null, vendedor: null }]) if (gana(o, mejor)) mejor = o;
    }
  }
  return mejor;
}

async function pedir(store: Vtex, filtro: string, city: City): Promise<unknown> {
  const headers = await vtexHeaders(store, city);
  // Sin región la tienda responde con precios de otra ciudad (salvo las de catálogo único).
  if (!headers) return [];
  const res = await fetch(`${store.api_root}/api/catalog_system/pub/products/search?${filtro}`, {
    headers,
    signal: AbortSignal.timeout(ESPERA_MS),
  });
  if (!res.ok) throw new Error(`${store.name}: HTTP ${res.status}`);
  return res.json();
}

// Las tiendas guardan el mismo código con el cero inicial o sin él.
const formas = (ean: string) => [...new Set([ean, ean.padStart(13, '0')])];

async function enVtex(store: Vtex, ean: string, city: City): Promise<EnUnaTienda | null> {
  return leerVtex(await pedir(store, formas(ean).map((e) => `fq=alternateIds_Ean:${e}`).join('&'), city), store, ean);
}

async function enAlgolia(store: Algolia, ean: string): Promise<EnUnaTienda | null> {
  const payload = await queryAlgolia(store, { query: '', hitsPerPage: 5, filters: formas(ean).map((e) => `objectID:${e}`).join(' OR ') });
  const o = parseAlgolia(payload, store, 5).find((x) => claveEan(x.ean) === ean);
  return o
    ? {
        tienda: store.id, nombreTienda: store.name, nombre: limpiarNombre(o.name), marca: o.brand, imagenes: o.image ? [o.image] : [],
        datos: [], seccion: o.categories.at(-1) ?? null, mercado: false, categoria: null, precio: o.price, url: o.url, vendedor: null,
      }
    : null;
}

// Los títulos de Jumbo y Olímpica traen la marca escrita normal; los de Éxito, en mayúsculas.
const PREFERENCIA = [
  'jumbo', 'olimpica', 'd1', 'easy', 'alkosto', 'ktronix', 'alkomprar', 'exito', 'carulla',
  'megatiendas', 'euro', 'mercacentro', 'mercaldas',
  'locatel', 'larebaja', 'colsubsidio',
  'pepeganga', 'homesentry', 'panamericana', 'tugo', 'haceb',
];

const rango = (id: string) => {
  const i = PREFERENCIA.indexOf(id);
  return i === -1 ? PREFERENCIA.length : i;
};

export function armarProducto(ean: string, halladas: EnUnaTienda[], fallaron: string[], medido: Date): Omit<Producto, 'similares'> | null {
  if (!halladas.length) return null;
  const enOrden = [...halladas].sort((a, b) => rango(a.tienda) - rango(b.tienda));
  const conMas = <T>(de: (h: EnUnaTienda) => T[]) => enOrden.reduce((a, b) => (de(b).length > de(a).length ? b : a));
  const conFicha = conMas((h) => h.datos);
  return {
    ean,
    nombre: enOrden[0].nombre,
    marca: enOrden.find((h) => h.marca)?.marca ?? null,
    imagenes: conMas((h) => h.imagenes).imagenes,
    ficha: conFicha.datos.length ? { tienda: conFicha.nombreTienda, datos: conFicha.datos } : null,
    seccion: enOrden.find((h) => h.seccion && !/^marcas?$/i.test(h.seccion))?.seccion ?? null,
    mercado: halladas.some((h) => h.mercado),
    precios: halladas
      .flatMap((h) => (h.precio === null ? [] : [{ tienda: h.tienda, nombre: h.nombreTienda, precio: h.precio, url: h.url, vendedor: h.vendedor }]))
      .sort((a, b) => Number(!!a.vendedor) - Number(!!b.vendedor) || a.precio - b.precio),
    agotadas: halladas.filter((h) => h.precio === null).map((h) => h.nombreTienda),
    fallaron,
    medido_en: medido.toISOString(),
  };
}

const ESPERA_MS = 6000;
const SIMILARES_MS = 3000;

const conTope = <T>(tarea: Promise<T>, ms: number): Promise<T> => {
  let reloj: ReturnType<typeof setTimeout>;
  return Promise.race([
    tarea,
    new Promise<never>((_, no) => { reloj = setTimeout(() => no(new Error('no respondió a tiempo')), ms); }),
  ]).finally(() => clearTimeout(reloj));
};

/** Lo más vendido de la misma sección, en una de las tiendas que tienen el producto. */
async function buscarSimilares(ean: string, halladas: EnUnaTienda[], city: City): Promise<Producto['similares']> {
  const de = halladas.find((h) => h.categoria && h.precio !== null) ?? halladas.find((h) => h.categoria);
  const store = vtexEn(city.id).find((s) => s.id === de?.tienda);
  if (!de || !store) return null;
  const lista = articulosVtex(await pedir(store, `fq=C:${de.categoria}&fq=sellerId:1&O=OrderByTopSaleDESC&_from=0&_to=15`, city), store.site);
  const productos = lista.filter((a) => claveEan(a.ean) !== ean).slice(0, 8);
  return productos.length >= 3 ? { tienda: store.name, productos } : null;
}

async function consultar(ean: string, city: City): Promise<Producto | null> {
  const tiendas = [
    ...vtexEn(city.id).map((s) => ({ s, leer: () => enVtex(s, ean, city) })),
    ...algoliaEn(city.id).map((s) => ({ s, leer: () => enAlgolia(s, ean) })),
  ];
  const respuestas = await Promise.allSettled(tiendas.map((t) => conTope(t.leer(), ESPERA_MS)));
  const halladas = respuestas.flatMap((r) => (r.status === 'fulfilled' && r.value ? [r.value] : []));
  const fallaron = tiendas.filter((_, i) => respuestas[i].status === 'rejected').map((t) => t.s.name);
  const producto = armarProducto(ean, halladas, fallaron, new Date());
  if (!producto) {
    // Si alguna no respondió, no se sabe si existe: no es lo mismo que «no está».
    if (fallaron.length) throw new Error(`sin respuesta de ${fallaron.join(', ')}`);
    return null;
  }
  const similares = await conTope(buscarSimilares(ean, halladas, city), SIMILARES_MS).catch(() => null);
  return { ...producto, similares };
}

const GUARDAR_MS = 15 * 60_000;
const GUARDAR_CON_FALLAS_MS = 2 * 60_000;
const MAX_GUARDADOS = 500;
const guardados = new Map<string, { vence: number; datos: Promise<Producto | null> }>();

// Cada página nueva consulta ocho tiendas. Los robots pueden recorrer miles: con este tope no hacen
// que las tiendas bloqueen al servidor y dejen sin precios a las personas.
const POR_MINUTO = { robot: 10, persona: 60 };
const ventana = { robot: { desde: 0, van: 0 }, persona: { desde: 0, van: 0 } };

export class Ocupado extends Error {}

export function hayCupo(quien: 'robot' | 'persona', ahora = Date.now()): boolean {
  const v = ventana[quien];
  if (ahora - v.desde >= 60_000) Object.assign(v, { desde: ahora, van: 0 });
  return ++v.van <= POR_MINUTO[quien];
}

export const esRobot = (agente: string | null) => !agente || /bot|crawl|spider|slurp|externalhit|preview|curl|python|headless/i.test(agente);

/** null: ninguna tienda lo publica. Lanza Ocupado si no hay cupo y Error si las tiendas no responden. */
export async function buscarProducto(ean: string, city: City, agente: string | null): Promise<Producto | null> {
  const key = `${city.id}:${ean}`;
  const hit = guardados.get(key);
  if (hit && hit.vence > Date.now()) return hit.datos;
  if (!hayCupo(esRobot(agente) ? 'robot' : 'persona')) throw new Ocupado();
  const entrada = { vence: Date.now() + GUARDAR_MS, datos: consultar(ean, city) };
  guardados.delete(key);
  guardados.set(key, entrada);
  while (guardados.size > MAX_GUARDADOS) guardados.delete(guardados.keys().next().value!);
  entrada.datos.then(
    (p) => { if (p && (p.fallaron.length || !p.similares)) entrada.vence = Date.now() + GUARDAR_CON_FALLAS_MS; },
    () => { if (guardados.get(key) === entrada) guardados.delete(key); },
  );
  return entrada.datos;
}
