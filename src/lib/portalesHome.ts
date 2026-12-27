// Lo que Alkosto y Falabella destacan hoy en sus portales.
// Alkosto publica el código de barras, así que cada oferta se compara con las demás tiendas.
// Falabella no lo publica: de ella solo se muestra su propio precio.
import copiaInicial from '../data/home-portales.json';
import { copiaDiaria } from './copiaDiaria';
import { buscarEnVtex, preciosDe, type EnTienda, type PrecioTienda } from './homePrecios';
import { STORES } from './providers';
import { parseAlgolia, queryAlgolia } from './providers/algolia';
import { parseFalabella } from './providers/falabella';

const COMPARAR_CON = ['exito', 'carulla', 'jumbo', 'olimpica', 'easy'];
const MAX = 8;
const UA = 'Mozilla/5.0';

export interface Destacado {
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
export interface CopiaPortal {
  medido_en: string;
  productos: Destacado[];
}

/** Quita medidas repetidas y separadores que las tiendas meten en el título. */
export function limpiarNombre(nombre: string): string {
  return nombre
    .replace(/["”]\s*Pulgadas/gi, '"')
    .replace(/\s\d+([.,]\d+)?\s?cm\b/gi, '')
    .replace(/\s*(?:\||\sI(?=\s)|\s[-–](?=\s))\s*/g, ', ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Ofertas de Alkosto que también vende otra tienda, en su orden y sin que una sección ocupe todo. */
export function elegirAlkosto(payload: unknown, porTienda: EnTienda[]): Destacado[] {
  const store = STORES.find((s) => s.id === 'alkosto')!;
  if (store.type !== 'algolia') return [];
  const porSeccion = new Map<string, number>();
  const out: Destacado[] = [];
  for (const o of parseAlgolia(payload, store, 50)) {
    // Un combo («TV + barra de sonido») puede llevar el mismo código que el producto solo.
    if (!o.ean || !o.image || o.name.includes('+ ') || out.length === MAX) continue;
    const otras = preciosDe(o.ean, porTienda);
    const seccion = o.name.split(' ')[0].toLowerCase();
    const van = porSeccion.get(seccion) ?? 0;
    if (!otras.length || van >= 3) continue;
    porSeccion.set(seccion, van + 1);
    out.push({ nombre: limpiarNombre(o.name), marca: o.brand, imagen: o.image, precio: o.price, url: o.url, otras });
  }
  return out;
}

async function consultarAlkosto(): Promise<CopiaPortal> {
  const store = STORES.find((s) => s.id === 'alkosto');
  if (store?.type !== 'algolia') throw new Error('Falta la configuración de Alkosto');
  const payload = await queryAlgolia(store, { query: '', filters: 'allcategories_string_mv:ofertas', hitsPerPage: 48 });
  const eans = parseAlgolia(payload, store, 48).flatMap((o) => o.ean ?? []);
  if (!eans.length) throw new Error('Alkosto no devolvió ofertas');
  // Si una tienda falla no se publica: diríamos «el más barato» sin haberla consultado.
  const productos = elegirAlkosto(payload, await Promise.all(COMPARAR_CON.map((id) => buscarEnVtex(id, eans))));
  if (!productos.length) throw new Error('Ninguna oferta de Alkosto está en otra tienda');
  return { medido_en: new Date().toISOString(), productos };
}

/** Colecciones que Falabella enlaza desde su portada. */
export function coleccionesFalabella(html: string): string[] {
  const nombres = [...html.matchAll(/falabella\.com\.co\/falabella-co\/collection\/([\w-]+)/g)].map((m) => m[1]);
  return [...new Set(nombres)].filter((n) => !/banco|cmr|puntos|seguro/i.test(n)).slice(0, 4);
}

/** Uno de cada colección por turno. */
export function alternar<T>(listas: T[][], max: number): T[] {
  const out: T[] = [];
  for (let i = 0; out.length < max && listas.some((l) => i < l.length); i++) {
    for (const l of listas) if (i < l.length && out.length < max) out.push(l[i]);
  }
  return out;
}

async function consultarFalabella(): Promise<CopiaPortal> {
  const store = STORES.find((s) => s.id === 'falabella');
  if (store?.type !== 'falabella') throw new Error('Falta la configuración de Falabella');
  const leer = async (ruta: string) => {
    const res = await fetch(`${store.site}/falabella-co${ruta}`, {
      headers: { Accept: 'text/html', 'User-Agent': UA },
      signal: AbortSignal.timeout(20000),
    });
    if (!res.ok) throw new Error(`Falabella: HTTP ${res.status}`);
    return res.text();
  };
  const nombres = coleccionesFalabella(await leer(''));
  const listas = await Promise.all(
    // Una colección vacía o caída no impide mostrar las demás.
    nombres.map((n) => leer(`/collection/${n}`).then((html) => parseFalabella(html, store, MAX, true)).catch(() => [])),
  );
  const vistos = new Set<string>();
  const productos = alternar(listas, 40)
    .filter((o) => o.image && !vistos.has(o.url) && vistos.add(o.url))
    .slice(0, MAX)
    .map((o): Destacado => ({
      nombre: limpiarNombre(o.name),
      marca: o.brand,
      imagen: o.image!.replace(/\/public$/, '/w=400,h=400,fit=pad'),
      precio: o.price,
      url: o.url,
      tarjeta: o.payment_price && o.payment_price < o.price ? o.payment_price : null,
    }));
  if (!productos.length) throw new Error('Falabella no devolvió productos');
  return { medido_en: new Date().toISOString(), productos };
}

export const consultarPortales = async () => {
  const [alkosto, falabella] = await Promise.all([consultarAlkosto(), consultarFalabella()]);
  return { alkosto, falabella };
};

const inicial = copiaInicial as { alkosto: CopiaPortal; falabella: CopiaPortal };
export const destacadosAlkosto = copiaDiaria('Alkosto', inicial.alkosto, consultarAlkosto);
export const destacadosFalabella = copiaDiaria('Falabella', inicial.falabella, consultarFalabella);
