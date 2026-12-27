// Precios del home: el mismo producto (mismo código de barras) en las tiendas VTEX.
// Una consulta por tienda trae todos los productos. El servidor los renueva una vez al día,
// sin base de datos; src/data/home-precios.json es la copia con la que arranca.
import productos from '../data/home-productos.json';
import copiaInicial from '../data/home-precios.json';
import { findCity } from './cities';
import { STORES } from './providers';
import { getRegionId, vtexSegment } from './providers/vtex';

export const TIENDAS_HOME = ['exito', 'carulla', 'jumbo', 'olimpica'] as const;
export type TiendaHome = (typeof TIENDAS_HOME)[number];

export interface PrecioTienda {
  tienda: TiendaHome;
  nombre: string;
  precio: number;
  url: string;
}
export interface CopiaPrecios {
  medido_en: string;
  /** Por código de barras, de menor a mayor precio. */
  precios: Record<string, PrecioTienda[]>;
}
export interface ProductoHome {
  ean: string;
  nombre: string;
  corto?: string;
  imagen: string;
  precios: PrecioTienda[];
}

const HORA = 60 * 60 * 1000;
const RENOVAR = 24 * HORA;
const ESPERAR = 48 * HORA; // tan vieja que vale la pena esperar un momento a la nueva
const VENCIDA = 7 * 24 * HORA; // no se muestra
const REINTENTO = HORA / 2;
const ESPERA_MAX = 2500;

const clave = (ean: unknown) => String(ean ?? '').replace(/\D/g, '').replace(/^0+/, '');
const EANS = new Map(productos.map((p) => [clave(p.ean), p.ean]));

type Hallado = { precio: number; url: string };

/** Lee la respuesta de una tienda. Si hay varias publicaciones del mismo código, la más barata. */
export function leerTienda(payload: unknown, site: string): Map<string, Hallado> {
  const out = new Map<string, Hallado>();
  if (!Array.isArray(payload)) return out;
  for (const product of payload) {
    for (const item of product?.items ?? []) {
      const ean = EANS.get(clave(item?.ean));
      if (!ean || !product.linkText) continue;
      for (const seller of item.sellers ?? []) {
        const { Price, AvailableQuantity } = seller?.commertialOffer ?? {};
        // Solo lo que vende la propia tienda (vendedor 1), igual que en el catálogo.
        if (seller?.sellerId !== '1' || !(Price > 0) || !(AvailableQuantity > 0)) continue;
        const actual = out.get(ean);
        if (!actual || Price < actual.precio) {
          out.set(ean, { precio: Price, url: `${site}/${product.linkText}/p` });
        }
      }
    }
  }
  return out;
}

export function armarCopia(porTienda: [TiendaHome, string, Map<string, Hallado>][], medido: Date): CopiaPrecios {
  const precios: CopiaPrecios['precios'] = {};
  for (const { ean } of productos) {
    precios[ean] = porTienda
      .flatMap(([tienda, nombre, hallados]) => {
        const hallado = hallados.get(ean);
        return hallado ? [{ tienda, nombre, ...hallado }] : [];
      })
      .sort((a, b) => a.precio - b.precio);
  }
  return { medido_en: medido.toISOString(), precios };
}

/** Falla si alguna tienda falla: así una copia nunca mezcla precios de días distintos. */
export async function consultarPrecios(): Promise<CopiaPrecios> {
  const bogota = findCity('bogota');
  // Las tiendas guardan el mismo código con el cero inicial o sin él.
  const codigos = productos.flatMap((p) => (p.ean.startsWith('0') ? [p.ean, clave(p.ean)] : [p.ean]));
  const filtro = codigos.map((ean) => `fq=alternateIds_Ean:${ean}`).join('&');
  const porTienda = await Promise.all(
    TIENDAS_HOME.map(async (id): Promise<[TiendaHome, string, Map<string, Hallado>]> => {
      const store = STORES.find((s) => s.id === id);
      if (store?.type !== 'vtex') throw new Error(`${id} no es una tienda VTEX`);
      const region = await getRegionId(store, bogota);
      if (!region) throw new Error(`${store.name} no publica precios para Bogotá`);
      const res = await fetch(`${store.api_root}/api/catalog_system/pub/products/search?${filtro}&_from=0&_to=49`, {
        headers: { Accept: 'application/json', Cookie: `vtex_segment=${vtexSegment(region)}`, 'User-Agent': 'Mozilla/5.0' },
        signal: AbortSignal.timeout(12000),
      });
      if (!res.ok) throw new Error(`${store.name}: HTTP ${res.status}`);
      const hallados = leerTienda(await res.json(), store.site);
      if (hallados.size === 0) throw new Error(`${store.name} no devolvió productos`);
      return [id, store.name, hallados];
    }),
  );
  return armarCopia(porTienda, new Date());
}

let copia = copiaInicial as CopiaPrecios;
let enCurso: Promise<void> | null = null;
let ultimoIntento = 0;

const edad = () => Date.now() - Date.parse(copia.medido_en);

function renovar(): Promise<void> {
  if (enCurso) return enCurso;
  if (Date.now() - ultimoIntento < REINTENTO) return Promise.resolve();
  ultimoIntento = Date.now();
  enCurso = consultarPrecios()
    .then((nueva) => { copia = nueva; })
    .catch((err) => console.error('[home] No se pudieron renovar los precios:', err instanceof Error ? err.message : err))
    .finally(() => { enCurso = null; });
  return enCurso;
}

/** null: no hay precios recientes y el home se muestra sin los módulos de precio. */
export async function preciosHome(): Promise<{ fecha: string; productos: Map<string, ProductoHome> } | null> {
  if (edad() > RENOVAR) {
    const pendiente = renovar();
    if (edad() > ESPERAR) await Promise.race([pendiente, new Promise((r) => setTimeout(r, ESPERA_MAX))]);
  }
  if (!(edad() < VENCIDA)) return null;
  return {
    fecha: new Date(copia.medido_en).toLocaleDateString('es-CO', { day: 'numeric', month: 'long', timeZone: 'America/Bogota' }),
    productos: new Map(productos.map((p) => [p.ean, { ...p, precios: copia.precios[p.ean] ?? [] }])),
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
