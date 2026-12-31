// Páginas de categoría desde el catálogo propio (docs/CATALOGO_PROPIO.md).
// Se enciende con CATALOGO=activado. Apagado, o si el catálogo no responde, devuelve null y la página busca en vivo.
import { createHash } from 'node:crypto';
import type { City, Offer, StoreOutcome } from './types';
import { searchWithAlternates } from './providers';
import { tiendasPara } from './mercado';
import { buildReport } from './ranking';
import { cop, tokens, unitPrice } from './normalize';

// Tiendas que el VPS copia cada noche: de estas no hace falta buscar en vivo. Es solo el punto de
// partida: cada respuesta dice cuáles están al día (`al_dia`). Agregar aquí las demás cuando el VPS
// las copie (scripts/catalogo/vps/copiar.sh). De Éxito, Carulla y Falabella se copia solo lo que venden ellas.
export const TIENDAS_COPIADAS = new Set(['exito', 'carulla', 'jumbo', 'olimpica', 'pricesmart', 'd1']);
// Con menos ofertas copiadas gana la búsqueda: «Música y pasatiempos» tenía 3, todas de licuadoras,
// y reemplazaban 48 productos. Se cuentan antes de filtrar, así que no cambia al usar los filtros.
const MIN_COPIADOS = 12;
// Solo hay precios copiados de Bogotá.
const CIUDADES = new Set(['bogota']);

export const PLP_POR_PAGINA = 20;
export const ORDENES = ['price-asc', 'price-desc', 'discount-desc', 'name-asc'] as const;
export const RANGOS: Record<string, [number | null, number | null]> = {
  'under-500k': [null, 500_000],
  '500k-1500k': [500_000, 1_500_000],
  '1500k-3000k': [1_500_000, 3_000_000],
  'over-3000k': [3_000_000, null],
};

export interface FiltrosPlp {
  tiendas?: string[];
  marcas?: string[];
  rango?: string;
  descuento?: boolean;
  orden?: string;
  pagina?: number;
}

export interface OfertaVista {
  store_id: string;
  store_name: string;
  name: string;
  brand: string;
  price: number;
  list_price: number | null;
  url: string;
  image: string | null;
  ean: string | null;
  unit_price: number | null;
  unit_label: string | null;
  others: { store_name: string; price: number; url: string }[];
}

export interface PaginaCatalogo {
  offers: OfertaVista[];
  total: number;
  stores: { nombre: string; cuenta: number }[];
  brands: { nombre: string; cuenta: number }[];
  verdict: Record<string, any> | null;
  /** Día de la copia más antigua que aparece en la página. */
  fecha: string | null;
  /** false: las tiendas en vivo no alcanzaron a responder y el navegador las pide después. */
  vivoListo: boolean;
}

export interface OfertaViva {
  nombre: string;
  marca: string | null;
  ean: string | null;
  tienda_id: string;
  tienda: string;
  url: string;
  imagen: string | null;
  precio: number;
  precio_lista: number | null;
}

/** La base guarda UPC y EAN-13 en la misma forma de 13 dígitos. */
export function ean13(code: string | null | undefined): string | null {
  const clean = (code ?? '').trim();
  if (/^\d{8}$/.test(clean)) return clean;
  return /^\d{12,14}$/.test(clean) ? clean.padStart(14, '0').replace(/^0/, '') : null;
}

export interface CategoriaPlp {
  id: string;
  query: string;
}

// Las tiendas los publican como un producto más de la categoría.
const SERVICIO = /^\s*(garant[ií]a|instalaci[oó]n)\b/i;

// Solo lo que coincide bien con la búsqueda: el catálogo ya trae lo demás, y con «lácteos y
// frescos» las tiendas de tecnología responden con neveras.
export function ofertasVivas(query: string, outcomes: StoreOutcome[]): OfertaViva[] {
  // Con una palabra, el modo de categoría ya exige que el título nombre el producto.
  const report = buildReport(query, outcomes, tokens(query).length === 1 ? 'category' : 'search');
  if (report.relaxed) return [];
  return (report.offers as Offer[])
    .filter((o) => !SERVICIO.test(o.name) || SERVICIO.test(query))
    .map((o) => ({
      nombre: o.name, marca: o.brand, ean: ean13(o.ean), tienda_id: o.store_id, tienda: o.store_name,
      url: o.url, imagen: o.image, precio: o.price, precio_lista: o.list_price,
    }));
}

const VIVO_MS = 10 * 60_000;
const VIVO_MAX = 200;
const vivo = new Map<string, { vence: number; ofertas: Promise<OfertaViva[]> }>();

// Tiendas con una copia completa de los últimos 3 días. Se empieza suponiendo que son todas y cada
// respuesta del catálogo lo corrige: la que se quede atrás vuelve a buscarse en vivo.
let alDia = [...TIENDAS_COPIADAS].sort();

function buscarVivo(categoria: CategoriaPlp, city: City, soloMemoria: boolean): Promise<OfertaViva[]> | null {
  const copiadas = new Set(alDia);
  const key = `${city.id}:${categoria.id}:${alDia}`;
  const hit = vivo.get(key);
  if (hit && hit.vence > Date.now()) return hit.ofertas;
  if (soloMemoria) return null;
  const incluye = tiendasPara(categoria.query);
  const ofertas = searchWithAlternates(categoria.query, city, 50, (id) => !copiadas.has(id) && incluye(id))
    .then((outcomes) => {
      // Con una tienda caída se vuelve a intentar pronto, no en diez minutos.
      const entry = vivo.get(key);
      if (entry && outcomes.some((o) => o.error)) entry.vence = Date.now() + 60_000;
      return ofertasVivas(categoria.query, outcomes);
    })
    .catch(() => {
      vivo.delete(key);
      return [];
    });
  vivo.delete(key);
  vivo.set(key, { vence: Date.now() + VIVO_MS, ofertas });
  while (vivo.size > VIVO_MAX) vivo.delete(vivo.keys().next().value!);
  return ofertas;
}

// Las visitas repetidas a una página no vuelven a la base: se guarda la respuesta unos minutos, y
// las que llegan a la vez esperan la misma consulta.
const PAGINA_MS = 10 * 60_000;
const PAGINA_MAX = 300;
const PAUSA_MS = 15_000;
const paginas = new Map<string, { vence: number; datos: Promise<any> }>();
let pausaHasta = 0;

// El VPS tiene 2 núcleos y los comparte: con 10 consultas grandes a la vez todas pasan de los 3 s y
// Supabase las corta. De a dos, salen todas.
const A_LA_VEZ = 2;
const ESPERA_MAX = 40;
let enCurso = 0;
const fila: (() => void)[] = [];

async function conTurno<T>(tarea: () => Promise<T>): Promise<T> {
  if (enCurso >= A_LA_VEZ) {
    if (fila.length >= ESPERA_MAX) throw new Error('demasiadas consultas en espera');
    await new Promise<void>((resolve) => fila.push(resolve));
  } else enCurso++;
  try {
    return await tarea();
  } finally {
    // El turno pasa directo al siguiente; solo se libera si no hay nadie esperando.
    const siguiente = fila.shift();
    if (siguiente) siguiente();
    else enCurso--;
  }
}

// Usa la dirección y la clave pública de los precios guardados (searchCache.ts): es el mismo Supabase.
// CATALOGO_URL la reemplaza solo para probar contra la base local (scripts/catalogo/servir-local.mjs).
export function conexion(): { url: string; key?: string } | null {
  if (process.env.CATALOGO_URL) return { url: process.env.CATALOGO_URL.replace(/\/$/, '') };
  if (!/^(activado|1|true|s[ií])$/i.test(process.env.CATALOGO?.trim() ?? '')) return null;
  const { SUPABASE_URL: url, SUPABASE_ANON_KEY: key } = process.env;
  return url && key ? { url: url.replace(/\/$/, ''), key } : null;
}

class SinFuncion extends Error {}

async function pedirCatalogo(funcion: string, body: string): Promise<any> {
  // Pudo fallar otra consulta mientras esta hacía fila.
  if (Date.now() < pausaHasta) throw new Error('en pausa tras un fallo');
  const { url, key } = conexion()!;
  try {
    const res = await fetch(`${url}/rest/v1/rpc/${funcion}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(key ? { apikey: key, Authorization: `Bearer ${key}` } : {}) },
      body,
      signal: AbortSignal.timeout(4000),
    });
    // La función no está instalada: la base está bien y las demás consultas siguen.
    if (res.status === 404) throw new SinFuncion(funcion);
    if (!res.ok) throw new Error(`${res.status} ${(await res.text()).slice(0, 200)}`);
    return await res.json();
  } catch (err) {
    if (err instanceof SinFuncion) throw err;
    // Si la base no da abasto, insistir la empeora y hace esperar a cada visita.
    pausaHasta = Date.now() + PAUSA_MS;
    throw err;
  }
}

export function consultar(params: Record<string, unknown>, funcion = 'catalogo_plp'): Promise<any> {
  const body = JSON.stringify(params);
  const key = createHash('sha1').update(funcion + body).digest('base64');
  const hit = paginas.get(key);
  if (hit && hit.vence > Date.now()) return hit.datos;
  const datos = conTurno(() => pedirCatalogo(funcion, body));
  paginas.delete(key);
  paginas.set(key, { vence: Date.now() + PAGINA_MS, datos });
  datos.catch(() => paginas.delete(key));
  while (paginas.size > PAGINA_MAX) paginas.delete(paginas.keys().next().value!);
  return datos;
}

export function vista(p: any): OfertaVista {
  const medida = unitPrice(p.nombre, p.precio);
  return {
    store_id: p.tienda_id, store_name: p.tienda, name: p.nombre, brand: p.marca, price: p.precio,
    list_price: p.precio_lista, url: p.url, image: p.imagen, ean: p.ean,
    unit_price: medida?.amount ?? null, unit_label: medida?.per ?? null,
    others: p.todas_tiendas.map((store_name: string, i: number) => ({ store_name, price: p.todos_precios[i], url: p.todas_urls[i] })).slice(1),
  };
}

function veredicto(destacado: any): Record<string, any> | null {
  if (!destacado) return null;
  const oferta = vista(destacado);
  const cara = oferta.others.at(-1)!;
  return {
    ...oferta,
    headline: oferta.name,
    detail: `${oferta.name} está en ${destacado.tiendas} tiendas: ${cop(oferta.price)} en ${oferta.store_name} y ${cop(cara.price)} en ${cara.store_name}.`,
    same_product: true,
    payment_note: null,
  };
}

export function catalogoDisponible(city: City): boolean {
  return conexion() !== null && CIUDADES.has(city.id);
}

/**
 * `esperaVivoMs`: cuánto se espera a las tiendas que no están copiadas. Con 0 solo se usa lo que ya
 * esté en memoria: así un buscador que recorre miles de páginas no las consulta en cada una.
 */
export async function paginaCatalogo(
  categoria: CategoriaPlp,
  city: City,
  filtros: FiltrosPlp = {},
  esperaVivoMs = 8000,
): Promise<PaginaCatalogo | null> {
  if (!catalogoDisponible(city)) return null;
  const [min, max] = RANGOS[filtros.rango ?? ''] ?? [null, null];
  const limite = Date.now() + esperaVivoMs;

  try {
    for (let intento = 1; ; intento++) {
      const usadas = String(alDia);
      let vivoListo = true;
      let reloj: ReturnType<typeof setTimeout> | undefined;
      const busqueda = buscarVivo(categoria, city, esperaVivoMs <= 0);
      if (!busqueda) vivoListo = false;
      const vivas = !busqueda ? [] : await Promise.race([
        busqueda,
        new Promise<OfertaViva[]>((resolve) => {
          reloj = setTimeout(() => { vivoListo = false; resolve([]); }, Math.max(limite - Date.now(), 0));
        }),
      ]);
      clearTimeout(reloj);

      const data = await consultar({
        p_categoria: categoria.id, p_ciudad: city.id,
        p_tiendas: filtros.tiendas ?? [], p_marcas: filtros.marcas ?? [],
        p_min: min, p_max: max, p_descuento: filtros.descuento ?? false,
        p_orden: filtros.orden ?? 'price-asc', p_pagina: filtros.pagina ?? 1, p_por_pagina: PLP_POR_PAGINA,
        p_vivo: vivas,
      });
      // Una categoría con casi nada copiado, o con todas las copias viejas, sigue como siempre: con lo
      // guardado o la búsqueda en todas las tiendas.
      if (data.copiados < MIN_COPIADOS) return null;
      if (String(data.al_dia) !== usadas) {
        alDia = [...data.al_dia].sort();
        // Se buscó en vivo sin una tienda que se quedó atrás (o de más): se repite una sola vez.
        if (intento === 1) continue;
      }
      return {
        offers: data.productos.map(vista), total: data.total, stores: data.tiendas, brands: data.marcas,
        verdict: veredicto(data.destacado), fecha: data.fecha, vivoListo,
      };
    }
  } catch (err) {
    console.error('Catálogo no disponible:', err instanceof Error ? err.message : err);
    return null;
  }
}
