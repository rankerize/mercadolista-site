// Lectura de tiendas para el home: listas de productos y precio por código de barras.
// Solo entra lo que vende la propia tienda, no los vendedores externos.
import type { CiudadHome } from './ciudadesHome';
import { buscarEnVtex, claveEan, pedirVtex, type EnTienda } from './homePrecios';
import { atiende, STORES, type StoreDef } from './providers';
import { parseAlgolia, queryAlgolia } from './providers/algolia';

export interface Articulo {
  ean: string;
  nombre: string;
  marca: string | null;
  imagen: string;
  precio: number;
  url: string;
  categoria: string;
}

type Vtex = Extract<StoreDef, { type: 'vtex' }>;
type Algolia = Extract<StoreDef, { type: 'algolia' }>;
const TODAS_VTEX = STORES.filter((s): s is Vtex => s.type === 'vtex');
const TODAS_ALGOLIA = STORES.filter((s): s is Algolia => s.type === 'algolia');
const EN_HOME = new Set(['exito', 'carulla', 'jumbo', 'olimpica', 'd1', 'easy']);
const EN_HOME_ALGOLIA = new Set(['alkosto', 'ktronix']);
/** Las VTEX que entran en el inicio (básicos, vitrinas y destacados). */
export const VTEX = TODAS_VTEX.filter((s) => EN_HOME.has(s.id));
/** Todas las VTEX que atienden una ciudad (buscador y página de producto). */
export const vtexEn = (cityId: string) => TODAS_VTEX.filter((s) => atiende(s, cityId));
/** Las Algolia que entran en el inicio (vitrinas y destacados). */
export const ALGOLIA = TODAS_ALGOLIA.filter((s) => EN_HOME_ALGOLIA.has(s.id));
/** Todas las Algolia que atienden una ciudad (página de producto). */
export const algoliaEn = (cityId: string) => TODAS_ALGOLIA.filter((s) => atiende(s, cityId));

/** Quita medidas repetidas y separadores que las tiendas meten en el título. */
export function limpiarNombre(nombre: string): string {
  return nombre
    .replace(/["”]\s*Pulgadas/gi, '"')
    .replace(/\s\d+([.,]\d+)?\s?cm\b/gi, '')
    .replace(/\s*(?:\||\sI(?=\s)|\s[-–](?=\s))\s*/g, ', ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function articulosVtex(payload: unknown, site: string): Articulo[] {
  if (!Array.isArray(payload)) return [];
  const out: Articulo[] = [];
  for (const p of payload) {
    for (const item of p?.items ?? []) {
      const oferta = item.sellers?.find((s: any) => s.sellerId === '1')?.commertialOffer;
      const imagen = item.images?.[0]?.imageUrl;
      if (!(oferta?.Price > 0) || !(oferta.AvailableQuantity > 0) || !imagen || !item.ean || !p.linkText) continue;
      out.push({
        ean: String(item.ean),
        nombre: limpiarNombre(String(p.productName)),
        marca: p.brand ? String(p.brand) : null,
        imagen: imagen.replace(/\/ids\/(\d+)\//, '/ids/$1-400-400/'),
        precio: oferta.Price,
        url: `${site}/${p.linkText}/p`,
        categoria: String(p.categories?.[0] ?? ''),
      });
      break; // una sola presentación por publicación
    }
  }
  return out;
}

/** `filtro` son parámetros del buscador VTEX, por ejemplo `ft=televisor`. */
export async function listaVtex(store: Vtex, filtro: string, ciudad: CiudadHome): Promise<Articulo[]> {
  return articulosVtex(await pedirVtex(store, `${filtro}&fq=sellerId:1`, ciudad), store.site);
}

/** Por categoría de la tienda o, si no se conoce su código, por texto. */
export async function listaAlgolia(store: Algolia, por: { categoria: string } | { texto: string }): Promise<Articulo[]> {
  const busqueda = 'texto' in por ? { query: por.texto } : { query: '', filters: `allcategories_string_mv:${por.categoria}` };
  const payload = await queryAlgolia(store, { ...busqueda, hitsPerPage: 48 });
  return parseAlgolia(payload, store, 48).flatMap((o) =>
    o.ean && o.image
      ? [{ ean: o.ean, nombre: limpiarNombre(o.name), marca: o.brand, imagen: o.image, precio: o.price, url: o.url, categoria: '' }]
      : [],
  );
}

/** Precio de cada código en todas las tiendas que lo publican. Falla si alguna falla: no se afirma «más barato» a medias. */
export async function preciosEnTiendas(eans: string[], ciudad: CiudadHome): Promise<EnTienda[]> {
  const unicos = [...new Map(eans.map((e) => [claveEan(e), e])).values()];
  const lotes = Array.from({ length: Math.ceil(unicos.length / 25) }, (_, i) => unicos.slice(i * 25, i * 25 + 25));
  const unir = async (id: string, nombre: string, leer: (lote: string[]) => Promise<EnTienda>): Promise<EnTienda> => {
    const partes = await Promise.all(lotes.map(leer));
    return [id, nombre, new Map(partes.flatMap(([, , m]) => [...m].map(([ean, h]) => [claveEan(ean), h] as const)))];
  };
  return Promise.all([
    ...VTEX.map((s) => unir(s.id, s.name, (lote) => buscarEnVtex(s.id, lote, ciudad))),
    ...ALGOLIA.map((s) => unir(s.id, s.name, (lote) => buscarEnAlgolia(s, lote))),
  ]);
}

async function buscarEnAlgolia(store: Algolia, eans: string[]): Promise<EnTienda> {
  const codigos = [...new Set(eans.flatMap((e) => [e, claveEan(e)]))];
  const payload = await queryAlgolia(store, { query: '', hitsPerPage: 80, filters: codigos.map((e) => `objectID:${e}`).join(' OR ') });
  return [store.id, store.name, new Map(parseAlgolia(payload, store, 80).flatMap((o) => (o.ean ? [[o.ean, { precio: o.price, url: o.url }]] : [])))];
}
