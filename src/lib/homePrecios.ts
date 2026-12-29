// Precios del home: el mismo producto (mismo código de barras) en varias tiendas.
// Una consulta por tienda trae todos los productos. src/data/home-precios.json es la copia inicial.
import productos from '../data/home-productos.json';
import copiaInicial from '../data/home-precios.json';
import { findCity } from './cities';
import { fechaCorta } from './copiaDiaria';
import { copiaPorCiudad, type CiudadHome } from './ciudadesHome';
import { STORES, type StoreDef } from './providers';
import { parseAlgolia, queryAlgolia } from './providers/algolia';
import { getRegionId, vtexSegment } from './providers/vtex';

/** Las tiendas que suman la canasta. Alkosto entra en la comparación, pero no vende mercado. */
export const TIENDAS_HOME = ['exito', 'carulla', 'jumbo', 'olimpica'] as const;

export interface PrecioTienda {
  tienda: string;
  nombre: string;
  precio: number;
  url: string;
}
export interface CopiaPrecios {
  medido_en: string;
  /** Por código de barras, de menor a mayor precio. */
  precios: Record<string, PrecioTienda[]>;
  /** Foto vigente: las tiendas cambian su dirección y la de home-productos.json deja de cargar. */
  imagenes?: Record<string, string>;
}
export interface ProductoHome {
  ean: string;
  nombre: string;
  corto?: string;
  imagen: string;
  precios: PrecioTienda[];
}

type Hallado = { precio: number; url: string; imagen?: string };
export type EnTienda = [id: string, nombre: string, hallados: Map<string, Hallado>];

export const claveEan = (ean: unknown) => String(ean ?? '').replace(/\D/g, '').replace(/^0+/, '');
const porClave = (eans: string[]) => new Map(eans.map((e) => [claveEan(e), e]));
// Las tiendas guardan el mismo código con el cero inicial o sin él.
const conYSinCero = (eans: string[]) => [...new Set(eans.flatMap((e) => [e, claveEan(e)]))];
const EANS = productos.map((p) => p.ean);

/** Lee la respuesta de una tienda. Si hay varias publicaciones del mismo código, la más barata. */
export function leerTienda(payload: unknown, site: string, eans = EANS): Map<string, Hallado> {
  const buscados = porClave(eans);
  const out = new Map<string, Hallado>();
  if (!Array.isArray(payload)) return out;
  for (const product of payload) {
    for (const item of product?.items ?? []) {
      const ean = buscados.get(claveEan(item?.ean));
      if (!ean || !product.linkText) continue;
      for (const seller of item.sellers ?? []) {
        const { Price, AvailableQuantity } = seller?.commertialOffer ?? {};
        // Solo lo que vende la propia tienda (vendedor 1), igual que en el catálogo.
        if (seller?.sellerId !== '1' || !(Price > 0) || !(AvailableQuantity > 0)) continue;
        const actual = out.get(ean);
        if (!actual || Price < actual.precio) {
          const imagen = item.images?.[0]?.imageUrl?.replace(/(\/ids\/\d+)(-\d+-\d+)?/, '$1-500-500');
          out.set(ean, { precio: Price, url: `${site}/${product.linkText}/p`, imagen });
        }
      }
    }
  }
  return out;
}

type TiendaVtex = Extract<StoreDef, { type: 'vtex' }>;
const EN_FILA = 3;
const filas = new Map<string, Promise<unknown>[]>();

/** Consulta el catálogo de una tienda VTEX en una ciudad: pocas a la vez, y reintenta si la tienda falla. */
export async function pedirVtex(store: TiendaVtex, filtro: string, ciudad: CiudadHome): Promise<any> {
  const carriles = filas.get(store.id) ?? Array.from({ length: EN_FILA }, () => Promise.resolve() as Promise<unknown>);
  filas.set(store.id, carriles);
  const turno = carriles.shift()!;
  const tarea = turno.then(() => pedirConReintento(store, filtro, ciudad));
  carriles.push(tarea.catch(() => {}));
  return tarea;
}

async function pedirConReintento(store: TiendaVtex, filtro: string, ciudad: CiudadHome): Promise<any> {
  const region = await getRegionId(store, findCity(ciudad));
  if (!region) throw new Error(`${store.name} no publica precios para ${findCity(ciudad).name}`);
  for (let intento = 0; ; intento++) {
    try {
      const res = await fetch(`${store.api_root}/api/catalog_system/pub/products/search?${filtro}&_from=0&_to=49`, {
        headers: { Accept: 'application/json', Cookie: `vtex_segment=${vtexSegment(region)}`, 'User-Agent': 'Mozilla/5.0' },
        signal: AbortSignal.timeout(12000),
      });
      if (!res.ok) throw new Error(`${store.name}: HTTP ${res.status}`);
      return await res.json();
    } catch (err) {
      if (intento === 3) throw err;
      await new Promise((r) => setTimeout(r, 700 * 2 ** intento));
    }
  }
}

/** Precio en una ciudad de cada código de barras en una tienda VTEX. */
export async function buscarEnVtex(id: string, eans: string[], ciudad: CiudadHome): Promise<EnTienda> {
  const store = STORES.find((s) => s.id === id);
  if (store?.type !== 'vtex') throw new Error(`${id} no es una tienda VTEX`);
  const filtro = conYSinCero(eans).map((ean) => `fq=alternateIds_Ean:${ean}`).join('&');
  return [id, store.name, leerTienda(await pedirVtex(store, filtro, ciudad), store.site, eans)];
}

async function buscarEnAlkosto(eans: string[]): Promise<EnTienda> {
  const store = STORES.find((s) => s.id === 'alkosto');
  if (store?.type !== 'algolia') throw new Error('Falta la configuración de Alkosto');
  const filters = conYSinCero(eans).map((e) => `objectID:${e}`).join(' OR ');
  const payload = await queryAlgolia(store, { query: '', hitsPerPage: 50, filters });
  const buscados = porClave(eans);
  const hallados = new Map<string, Hallado>();
  for (const o of parseAlgolia(payload, store, 50)) {
    const ean = buscados.get(claveEan(o.ean));
    if (ean) hallados.set(ean, { precio: o.price, url: o.url });
  }
  return [store.id, store.name, hallados];
}

export function preciosDe(ean: string, porTienda: EnTienda[]): PrecioTienda[] {
  return porTienda
    .flatMap(([tienda, nombre, hallados]) => {
      const hallado = hallados.get(ean);
      return hallado ? [{ tienda, nombre, precio: hallado.precio, url: hallado.url }] : [];
    })
    .sort((a, b) => a.precio - b.precio);
}

/** La foto actual de cada producto, de la misma tienda de donde se eligió. */
function imagenesDe(porTienda: EnTienda[]): Record<string, string> {
  return Object.fromEntries(productos.flatMap(({ ean, imagen }) => {
    const origen = new URL(imagen).host;
    const actual = porTienda.map(([, , h]) => h.get(ean)?.imagen).find((url) => url && new URL(url).host === origen);
    return actual ? [[ean, actual]] : [];
  }));
}

export function armarCopia(porTienda: EnTienda[], medido: Date): CopiaPrecios {
  return {
    medido_en: medido.toISOString(),
    precios: Object.fromEntries(EANS.map((ean) => [ean, preciosDe(ean, porTienda)])),
    imagenes: imagenesDe(porTienda),
  };
}

/** Falla si alguna tienda falla: así una copia nunca mezcla precios de días distintos. */
export async function consultarPrecios(ciudad: CiudadHome): Promise<CopiaPrecios> {
  const porTienda = await Promise.all([...TIENDAS_HOME.map((id) => buscarEnVtex(id, EANS, ciudad)), buscarEnAlkosto(EANS)]);
  const vacia = porTienda.find(([, , hallados]) => hallados.size === 0);
  if (vacia) throw new Error(`${vacia[1]} no devolvió productos`);
  return armarCopia(porTienda, new Date());
}

const vigente = copiaPorCiudad('los precios', 'precios', copiaInicial as CopiaPrecios, consultarPrecios);

/** null: no hay precios recientes y el home se muestra sin los módulos de precio. */
export async function preciosHome(ciudad: CiudadHome): Promise<{ fecha: string; productos: Map<string, ProductoHome> } | null> {
  const copia = await vigente(ciudad);
  return copia && {
    fecha: fechaCorta(copia.medido_en),
    productos: new Map(productos.map((p) => [p.ean, { ...p, imagen: copia.imagenes?.[p.ean] ?? p.imagen, precios: copia.precios[p.ean] ?? [] }])),
  };
}

export const pesos = (n: number) => `$${Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.')}`;

/** «Carulla y Éxito» cuando empatan en ese precio. */
export function tiendasEn(precios: PrecioTienda[], precio: number): string {
  const n = precios.filter((p) => p.precio === precio).map((p) => p.nombre);
  return n.length < 2 ? (n[0] ?? '') : `${n.slice(0, -1).join(', ')} y ${n.at(-1)}`;
}

/** Hay algo que comparar: dos tiendas o más, con precios distintos. */
export const comparable = (p: ProductoHome | undefined): p is ProductoHome =>
  !!p && p.precios.length > 1 && p.precios[0].precio < p.precios.at(-1)!.precio;
