// Páginas de categoría desde el catálogo propio (docs/CATALOGO_PROPIO.md).
// Sin CATALOGO_URL, o si el catálogo no responde, devuelve null y la página busca en vivo.
import type { City, Offer, StoreOutcome } from './types';
import { searchWithAlternates } from './providers';
import { buildReport } from './ranking';
import { cop, normalize, tokens, unitPrice } from './normalize';

// Tiendas copiadas completas: de estas no hace falta buscar en vivo. De Éxito, Carulla y Falabella
// solo se copia lo que venden ellas, así que sus vendedores externos no salen en las categorías.
export const TIENDAS_COPIADAS = new Set([
  'exito', 'carulla', 'jumbo', 'olimpica', 'd1', 'easy', 'alkosto', 'ktronix', 'falabella',
]);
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
  name: string;
  query: string;
}

const PUBLICO = /\b(hombres?|mujer(es)?|nin[oa]s?|bebes?|perros?|gatos?|adultos?|infantil(es)?)\b/;

// El árbol antepone la sección a los nombres cortos: «semillas arroz», «cocina wok». Ninguna
// tienda titula así, de modo que se quita, salvo que diga para quién es («mujer brasieres»).
export function consultaViva({ name, query }: CategoriaPlp): { query: string; recortada: boolean } {
  const [nombre, completa] = [normalize(name), normalize(query)];
  if (!completa.endsWith(` ${nombre}`)) return { query: query || name.toLowerCase(), recortada: false };
  if (PUBLICO.test(completa.slice(0, -nombre.length))) return { query, recortada: false };
  return { query: name.toLowerCase(), recortada: true };
}

// Las tiendas los publican como un producto más de la categoría.
const SERVICIO = /^\s*(garant[ií]a|instalaci[oó]n)\b/i;

const singular = (word: string) => word.replace(/e?s$/, '');

// Sin la sección, «arroz» también encuentra «Chunky cordero, arroz y salmón»: el nombre debe ir
// de primero o después de la marca.
function empiezaPor(name: string, titulo: string): boolean {
  if (PUBLICO.test(normalize(name))) return true; // «Alimento húmedo perros» va en Perros
  const principal = singular(tokens(name)[0] ?? '');
  return tokens(titulo).slice(0, 2).some((t) => singular(t) === principal);
}

// «Micrófono para celular» no es un celular. «Alimento para perros» sí va en Perros.
function esAccesorio(name: string, titulo: string): boolean {
  const principal = singular(tokens(name)[0] ?? '');
  if (!principal || PUBLICO.test(normalize(name))) return false;
  const antes = normalize(titulo).split(/\s+/);
  const lugar = antes.findIndex((t) => singular(t) === principal);
  return lugar > 0 && antes[lugar - 1] === 'para';
}

// Solo lo que coincide bien con la búsqueda: el catálogo ya trae lo demás, y con «lácteos y
// frescos» las tiendas de tecnología responden con neveras.
export function ofertasVivas(categoria: CategoriaPlp, outcomes: StoreOutcome[]): OfertaViva[] {
  const { query, recortada } = consultaViva(categoria);
  const report = buildReport(query, outcomes, 'search');
  if (report.relaxed) return [];
  return (report.offers as Offer[])
    .filter((o) => !SERVICIO.test(o.name) || SERVICIO.test(query))
    .filter((o) => !esAccesorio(categoria.name, o.name))
    .filter((o) => !recortada || empiezaPor(categoria.name, o.name))
    .map((o) => ({
      nombre: o.name, marca: o.brand, ean: ean13(o.ean), tienda_id: o.store_id, tienda: o.store_name,
      url: o.url, imagen: o.image, precio: o.price, precio_lista: o.list_price,
    }));
}

const VIVO_MS = 10 * 60_000;
const VIVO_MAX = 200;
const vivo = new Map<string, { vence: number; ofertas: Promise<OfertaViva[]> }>();

function buscarVivo(categoria: CategoriaPlp, city: City): Promise<OfertaViva[]> {
  const key = `${city.id}:${categoria.id}`;
  const hit = vivo.get(key);
  if (hit && hit.vence > Date.now()) return hit.ofertas;
  const ofertas = searchWithAlternates(consultaViva(categoria).query, city, 50, (id) => !TIENDAS_COPIADAS.has(id))
    .then((outcomes) => {
      // Con una tienda caída se vuelve a intentar pronto, no en diez minutos.
      const entry = vivo.get(key);
      if (entry && outcomes.some((o) => o.error)) entry.vence = Date.now() + 60_000;
      return ofertasVivas(categoria, outcomes);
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

function vista(p: any): OfertaVista {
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
  return Boolean(process.env.CATALOGO_URL) && CIUDADES.has(city.id);
}

export async function paginaCatalogo(
  categoria: CategoriaPlp,
  city: City,
  filtros: FiltrosPlp = {},
  esperaVivoMs = 8000,
): Promise<PaginaCatalogo | null> {
  if (!catalogoDisponible(city)) return null;

  let vivoListo = true;
  let reloj: ReturnType<typeof setTimeout> | undefined;
  const vivas = await Promise.race([
    buscarVivo(categoria, city),
    new Promise<OfertaViva[]>((resolve) => {
      reloj = setTimeout(() => { vivoListo = false; resolve([]); }, esperaVivoMs);
    }),
  ]);
  clearTimeout(reloj);

  const [min, max] = RANGOS[filtros.rango ?? ''] ?? [null, null];
  const key = process.env.CATALOGO_KEY;
  try {
    const res = await fetch(`${process.env.CATALOGO_URL!.replace(/\/$/, '')}/rest/v1/rpc/catalogo_plp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(key ? { apikey: key, Authorization: `Bearer ${key}` } : {}) },
      body: JSON.stringify({
        p_categoria: categoria.id, p_ciudad: city.id,
        p_tiendas: filtros.tiendas ?? [], p_marcas: filtros.marcas ?? [],
        p_min: min, p_max: max, p_descuento: filtros.descuento ?? false,
        p_orden: filtros.orden ?? 'price-asc', p_pagina: filtros.pagina ?? 1, p_por_pagina: PLP_POR_PAGINA,
        p_vivo: vivas,
      }),
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) throw new Error(`${res.status} ${(await res.text()).slice(0, 200)}`);
    const data = await res.json();
    // Una categoría sin nada copiado sigue como siempre, con la búsqueda en todas las tiendas.
    if (!data.copiados) return null;
    return {
      offers: data.productos.map(vista), total: data.total, stores: data.tiendas, brands: data.marcas,
      verdict: veredicto(data.destacado), fecha: data.fecha, vivoListo,
    };
  } catch (err) {
    console.error('Catálogo no disponible:', err instanceof Error ? err.message : err);
    return null;
  }
}
