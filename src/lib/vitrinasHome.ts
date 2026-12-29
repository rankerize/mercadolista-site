// Vitrinas del home por categoría y la del iPhone 18, con el enlace directo al producto en cada tienda.
import copiaInicial from '../data/home-vitrinas.json';
import { copiaPorCiudad, type CiudadHome } from './ciudadesHome';
import { claveEan, preciosDe, type EnTienda, type PrecioTienda } from './homePrecios';
import { fotoFalabella, leerFalabella, productosFalabella } from './portalesHome';
import { ALGOLIA, listaAlgolia, listaVtex, preciosEnTiendas, VTEX, type Articulo } from './tiendasHome';

const MAX = 8;

export interface Ficha {
  /** Abre la página del producto; sin código, la tarjeta lleva a la tienda. */
  ean?: string;
  nombre: string;
  imagen: string;
  /** De menor a mayor; cada uno lleva al producto en su tienda. */
  precios: PrecioTienda[];
}
export const VITRINAS = ['celulares', 'televisores', 'tv32', 'portatiles', 'neveras', 'lavadoras', 'iphone'] as const;
export type CopiaVitrinas = { medido_en: string } & Record<(typeof VITRINAS)[number], Ficha[]>;

const ES_TV = /^(smart\s?)?(tv|televisor)\b/i;
const pulgadas = (nombre: string) => Number(nombre.match(/\b(\d{2,3})\s*(?:"|”|''|pulgadas|pulg)/i)?.[1] ?? 0);
export const es32 = (nombre: string) => ES_TV.test(nombre) && pulgadas(nombre) === 32;
export const esTvGrande = (nombre: string) => ES_TV.test(nombre) && pulgadas(nombre) > 32;
export const esCelular = (nombre: string) => /^(celular|iphone|smartphone)\b/i.test(nombre) && !/reacondicionad/i.test(nombre);

type Vitrina = Exclude<(typeof VITRINAS)[number], 'iphone'>;
const BUSQUEDAS: { id: Vitrina; texto: string; categoria?: (id: string) => string; sirve: (nombre: string) => boolean }[] = [
  // El iPhone 18 tiene su propia vitrina.
  { id: 'celulares', texto: 'celular', categoria: (id) => (id === 'alkosto' ? 'BI_101_ALKOS' : 'BI_101_KTRON'), sirve: (n) => esCelular(n) && !/iphone\s*18/i.test(n) },
  { id: 'televisores', texto: 'televisor', categoria: (id) => (id === 'alkosto' ? 'BI_120_ALKOS' : 'BI_120_KTRON'), sirve: esTvGrande },
  { id: 'tv32', texto: 'televisor 32', categoria: () => 'televisor-32-pulgadas', sirve: es32 },
  { id: 'portatiles', texto: 'portatil', sirve: (n) => /^(computador\s+)?port[aá]til\b/i.test(n) },
  { id: 'neveras', texto: 'nevera', sirve: (n) => /^(nevera|nevec[oó]n|refrigerador)\b/i.test(n) && !/port[aá]til|icopor|\bcava\b/i.test(n) },
  { id: 'lavadoras', texto: 'lavadora', sirve: (n) => /^(lavadora|lavasecadora)\b/i.test(n) },
];

/** Une las listas por código de barras: primero lo que aparece en más tiendas. */
export function candidatos(listas: Articulo[][], sirve: (nombre: string) => boolean, max = 30): Articulo[] {
  const vistos = new Map<string, { a: Articulo; veces: number; puesto: number }>();
  for (const lista of listas) {
    lista.forEach((a, puesto) => {
      if (!sirve(a.nombre) || a.nombre.includes('+ ')) return;
      const previo = vistos.get(claveEan(a.ean));
      if (previo) {
        previo.veces++;
        previo.puesto = Math.min(previo.puesto, puesto);
      } else vistos.set(claveEan(a.ean), { a, veces: 1, puesto });
    });
  }
  return [...vistos.values()].sort((x, y) => y.veces - x.veces || x.puesto - y.puesto).slice(0, max).map((v) => v.a);
}

/** Solo productos con dos tiendas o más, y máximo tres de una marca. */
export function armarFichas(lista: Articulo[], porTienda: EnTienda[]): Ficha[] {
  const porMarca = new Map<string, number>();
  return lista
    .map((a) => ({ ean: claveEan(a.ean), marca: (a.marca ?? '').toLowerCase(), nombre: a.nombre, imagen: a.imagen, precios: preciosDe(claveEan(a.ean), porTienda) }))
    .filter((f) => {
      const van = porMarca.get(f.marca) ?? 0;
      if (f.precios.length < 2 || van >= 3) return false;
      porMarca.set(f.marca, van + 1);
      return true;
    })
    .slice(0, MAX)
    .map(({ ean, nombre, imagen, precios }) => ({ ean, nombre, imagen, precios }));
}

/** «iPhone 18 Pro Max, 256 GB». null si no es un iPhone 18 nuevo con capacidad clara. */
export function modeloIphone(nombre: string): string | null {
  if (/reacondicionad|funda|estuche|case|protector|vidrio|\+/i.test(nombre)) return null;
  const modelo = nombre.match(/\biphone\s+18(?:\s+(pro\s+max|pro|plus|air|e))?\b/i);
  // La capacidad es la cifra más alta: la otra es la memoria RAM.
  const gb = Math.max(0, ...[...nombre.matchAll(/(\d+)\s*(gb|tb|teras?)\b/gi)].map((m) => Number(m[1]) * (/gb/i.test(m[2]) ? 1 : 1000)));
  if (!modelo || gb < 128) return null;
  const variante = modelo[1] ? ` ${modelo[1].toLowerCase().replace(/\s+/g, ' ').replace(/\b[a-z]{2,}/g, (l) => l[0].toUpperCase() + l.slice(1))}` : '';
  return `iPhone 18${variante}, ${gb >= 1000 ? `${gb / 1000}\u00a0TB` : `${gb}\u00a0GB`}`;
}

type EnVenta = { tienda: string; nombreTienda: string; nombre: string; imagen: string; precio: number; url: string; ean?: string };

/** Agrupa por modelo y capacidad; de cada tienda queda el color más barato. */
export function fichasIphone(ofertas: EnVenta[]): Ficha[] {
  const grupos = new Map<string, { imagen: string; tiendas: Map<string, PrecioTienda>; conCodigo?: EnVenta }>();
  for (const o of ofertas) {
    const modelo = modeloIphone(o.nombre);
    if (!modelo) continue;
    const g = grupos.get(modelo) ?? { imagen: o.imagen, tiendas: new Map() };
    grupos.set(modelo, g);
    if (o.ean && (!g.conCodigo || o.precio < g.conCodigo.precio)) g.conCodigo = o;
    const actual = g.tiendas.get(o.tienda);
    if (!actual || o.precio < actual.precio) g.tiendas.set(o.tienda, { tienda: o.tienda, nombre: o.nombreTienda, precio: o.precio, url: o.url });
  }
  return [...grupos]
    .map(([nombre, g]) => ({ ...(g.conCodigo ? { ean: claveEan(g.conCodigo.ean) } : {}), nombre, imagen: g.imagen, precios: [...g.tiendas.values()].sort((a, b) => a.precio - b.precio) }))
    .filter((f) => f.precios.length > 1)
    .sort((a, b) => a.precios[0].precio - b.precios[0].precio);
}

async function buscarIphone(ciudad: CiudadHome): Promise<Ficha[]> {
  const deTienda = (id: string, nombreTienda: string) => (a: Articulo): EnVenta => ({ ...a, tienda: id, nombreTienda });
  const listas = await Promise.all([
    ...ALGOLIA.map((s) => listaAlgolia(s, { categoria: 'iphone-18' }).then((l) => l.map(deTienda(s.id, s.name)))),
    ...VTEX.map((s) => listaVtex(s, 'ft=iphone%2018', ciudad).then((l) => l.map(deTienda(s.id, s.name)))),
    leerFalabella('/search?Ntt=iphone%2018').then((html) =>
      productosFalabella(html, 48).map((o): EnVenta => ({
        tienda: o.store_id, nombreTienda: o.store_name, nombre: o.name, imagen: fotoFalabella(o.image!), precio: o.price, url: o.url,
      })),
    ),
  ]);
  return fichasIphone(listas.flat());
}

export async function consultarVitrinas(ciudad: CiudadHome): Promise<CopiaVitrinas> {
  const [iphone, ...listas] = await Promise.all([
    buscarIphone(ciudad),
    ...BUSQUEDAS.map(async (b) =>
      candidatos(
        await Promise.all([
          ...ALGOLIA.map((s) => listaAlgolia(s, b.categoria ? { categoria: b.categoria(s.id) } : { texto: b.texto })),
          ...VTEX.map((s) => listaVtex(s, `ft=${encodeURIComponent(b.texto)}&O=OrderByTopSaleDESC`, ciudad)),
        ]),
        b.sirve,
      ),
    ),
  ] as const);
  const lecturas = listas as Articulo[][];
  const porTienda = await preciosEnTiendas(lecturas.flat().map((a) => a.ean), ciudad);
  const fichas = Object.fromEntries(BUSQUEDAS.map((b, i) => [b.id, armarFichas(lecturas[i], porTienda)])) as Record<Vitrina, Ficha[]>;
  if (!fichas.celulares.length || !fichas.televisores.length) throw new Error('Las tiendas no devolvieron celulares o televisores');
  return { medido_en: new Date().toISOString(), ...fichas, iphone };
}

export const vitrinasHome = copiaPorCiudad('las vitrinas', 'vitrinas', copiaInicial as CopiaVitrinas, consultarVitrinas);
