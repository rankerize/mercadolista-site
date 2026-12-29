// Lo más destacado de cada tienda: lo más vendido (VTEX), las ofertas (Alkosto y Ktronix)
// y las colecciones de la portada (Falabella). Lo que tiene código de barras se compara con las demás.
import copiaInicial from '../data/home-portales.json';
import { copiaPorCiudad, type CiudadHome } from './ciudadesHome';
import { vencida } from './copiaDiaria';
import { claveEan, preciosDe, type EnTienda, type PrecioTienda } from './homePrecios';
import { STORES } from './providers';
import { parseFalabella } from './providers/falabella';
import { ALGOLIA, limpiarNombre, listaAlgolia, listaVtex, preciosEnTiendas, VTEX, type Articulo } from './tiendasHome';

const MAX = 8;
// Las tiendas nacionales nuevas entran al final sin tocar esta lista.
const ORDEN = [...new Set(['exito', 'jumbo', 'alkosto', 'falabella', 'olimpica', 'd1', 'carulla', 'ktronix', 'easy', ...VTEX.map((s) => s.id), ...ALGOLIA.map((s) => s.id)])];
// Son la misma empresa y publican el mismo precio: compararlas entre sí no dice nada.
const HERMANAS: Record<string, string> = { alkosto: 'ktronix', ktronix: 'alkosto' };

export interface Destacado {
  /** Falabella no lo publica. */
  ean?: string;
  nombre: string;
  marca: string | null;
  imagen: string;
  precio: number;
  url: string;
  /** Precio con la tarjeta de la tienda. */
  tarjeta?: number | null;
  /** El mismo producto en otras tiendas, de menor a mayor. */
  otras?: PrecioTienda[];
}
export interface Portal {
  id: string;
  nombre: string;
  medido_en: string;
  productos: Destacado[];
}
export interface CopiaPortales {
  medido_en: string;
  portales: Portal[];
}

// Cobros y servicios que las tiendas venden como producto, y licores, que no van en la portada.
const NO_ES_PRODUCTO = /\b(bolsa (de )?(papel|compostable)|flete|remerca|recarga|bono|tarjeta de regalo|cerveza|vino|aguardiente|ron|whisky|vodka|tequila|cigarrillos?)\b/i;
const NO_VA = /servicios|licor|cerveza|vinos|tabaco|cigarr/i;

/** En el orden de la tienda, sin que una misma sección ocupe todo. */
export function elegir(lista: Articulo[], max = MAX): Articulo[] {
  const porSeccion = new Map<string, number>();
  const vistos = new Set<string>();
  return lista
    .filter((a) => {
      // Un combo («TV + barra de sonido») puede llevar el mismo código que el producto solo.
      if (a.nombre.includes('+ ') || NO_ES_PRODUCTO.test(a.nombre) || NO_VA.test(a.categoria)) return false;
      const seccion = a.categoria || a.nombre.split(' ')[0].toLowerCase();
      const van = porSeccion.get(seccion) ?? 0;
      if (van >= 2 || vistos.has(claveEan(a.ean))) return false;
      porSeccion.set(seccion, van + 1);
      vistos.add(claveEan(a.ean));
      return true;
    })
    .slice(0, max);
}

export function comparar(id: string, a: Articulo, porTienda: EnTienda[]): Destacado {
  const { nombre, marca, imagen, precio, url } = a;
  const otras = preciosDe(claveEan(a.ean), porTienda.filter(([t]) => t !== id && t !== HERMANAS[id]));
  return { ean: claveEan(a.ean), nombre, marca, imagen, precio, url, otras };
}

/** Colecciones que Falabella enlaza desde su portada. */
export function coleccionesFalabella(html: string): string[] {
  const nombres = [...html.matchAll(/falabella\.com\.co\/falabella-co\/collection\/([\w-]+)/g)].map((m) => m[1]);
  return [...new Set(nombres)].filter((n) => !/banco|cmr|puntos|seguro/i.test(n)).slice(0, 4);
}

/** Uno de cada lista por turno. */
export function alternar<T>(listas: T[][], max: number): T[] {
  const out: T[] = [];
  for (let i = 0; out.length < max && listas.some((l) => i < l.length); i++) {
    for (const l of listas) if (i < l.length && out.length < max) out.push(l[i]);
  }
  return out;
}

export async function leerFalabella(ruta: string): Promise<string> {
  const res = await fetch(`https://www.falabella.com.co/falabella-co${ruta}`, {
    headers: { Accept: 'text/html', 'User-Agent': 'Mozilla/5.0' },
    signal: AbortSignal.timeout(20000),
  });
  if (!res.ok) throw new Error(`Falabella: HTTP ${res.status}`);
  return res.text();
}

export const productosFalabella = (html: string, limite: number) => {
  const store = STORES.find((s) => s.id === 'falabella');
  if (store?.type !== 'falabella') throw new Error('Falta la configuración de Falabella');
  return parseFalabella(html, store, limite, true).filter((o) => o.image);
};

export const fotoFalabella = (url: string) => url.replace(/\/public$/, '/w=400,h=400,fit=pad');

async function destacadosFalabella(): Promise<Destacado[]> {
  const nombres = coleccionesFalabella(await leerFalabella(''));
  const listas = await Promise.all(
    // Una colección vacía o caída no impide mostrar las demás.
    nombres.map((n) => leerFalabella(`/collection/${n}`).then((html) => productosFalabella(html, MAX)).catch(() => [])),
  );
  const vistos = new Set<string>();
  return alternar(listas, 40)
    .filter((o) => !vistos.has(o.url) && vistos.add(o.url))
    .slice(0, MAX)
    .map((o) => ({
      nombre: limpiarNombre(o.name),
      marca: o.brand,
      imagen: fotoFalabella(o.image!),
      precio: o.price,
      url: o.url,
      tarjeta: o.payment_price && o.payment_price < o.price ? o.payment_price : null,
    }));
}

/** Si una tienda falla, conserva lo último que se leyó de ella, con su fecha. */
export async function consultarPortales(ciudad: CiudadHome, previa: CopiaPortales): Promise<CopiaPortales> {
  const listas = [
    ...VTEX.map((s) => ({ id: s.id as string, leer: () => listaVtex(s, 'O=OrderByTopSaleDESC', ciudad) })),
    ...ALGOLIA.map((s) => ({ id: s.id as string, leer: () => listaAlgolia(s, { categoria: 'ofertas' }) })),
  ];
  const [falabella, ...leidas] = await Promise.allSettled([destacadosFalabella(), ...listas.map((l) => l.leer().then((a) => elegir(a)))] as const);
  const articulos = new Map<string, Articulo[]>();
  listas.forEach(({ id }, i) => {
    const r = leidas[i] as PromiseSettledResult<Articulo[]>;
    if (r.status === 'fulfilled' && r.value.length) articulos.set(id, r.value);
    else console.error(`[home] Sin destacados nuevos de ${id}:`, r.status === 'rejected' ? r.reason?.message : 'lista vacía');
  });
  const porTienda = await preciosEnTiendas([...articulos.values()].flat().map((a) => a.ean), ciudad);

  const medido_en = new Date().toISOString();
  const portales = ORDEN.flatMap((id): Portal[] => {
    const nuevos = id === 'falabella'
      ? (falabella.status === 'fulfilled' ? falabella.value : [])
      : (articulos.get(id) ?? []).map((a) => comparar(id, a, porTienda));
    if (nuevos.length) return [{ id, nombre: STORES.find((s) => s.id === id)!.name, medido_en, productos: nuevos }];
    return previa.portales.filter((p) => p.id === id);
  });
  return { medido_en, portales };
}

const vigente = copiaPorCiudad('los destacados', 'portales', copiaInicial as CopiaPortales, consultarPortales);
export const portalesHome = async (ciudad: CiudadHome) => (await vigente(ciudad))?.portales.filter((p) => !vencida(p.medido_en)) ?? [];
