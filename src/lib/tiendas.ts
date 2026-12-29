// Páginas /tiendas y /tiendas/{tienda}: qué se encuentra en cada tienda y dónde sale más barata.
// Los precios salen de lo guardado cada día (search_pages) en Bogotá. De la tienda que no está allí se lee
// una muestra una vez al día (`muestraDe`); las demás no se consultan al abrir estas páginas.
import { eanValido, enlaceProducto } from './enlaceProducto';
import type { ContenidoSeo } from './guiasDepartamentos';
import { PREGUNTA_PRECIOS } from './guiasDepartamentos';
import { cop } from './normalize';
import { STORE_CARD_NAMES } from './payments';
import { findCity } from './cities';
import { copiaDiaria } from './copiaDiaria';
import { FICHAS, type FichaTienda } from './fichasTiendas';
import { atiende, searchStores } from './providers';
import { cacheConfig } from './searchCache';
import { seedSlug } from './searchKeys';
import { SEEDS } from './searchSeeds';
import { isProduct } from './searchSnapshot';
import type { City, Offer } from './types';

export interface Tienda {
  id: string;
  nombre: string;
  tipo: string;
  sitio: string;
  soloSocios: boolean;
  /** De dónde son los precios de su página: Bogotá o, si no vende allí, su primera ciudad. */
  ciudad: City;
}

const TIPOS: Record<FichaTienda['clase'], string> = {
  supermercado: 'Supermercado',
  tecnologia: 'Tecnología y hogar',
  hogar: 'Hogar y construcción',
};

const vendeEn = (f: FichaTienda, ciudad: string) => atiende({ cities: f.ciudades }, ciudad);

export const TIENDAS: Tienda[] = FICHAS.map((f) => ({
  id: f.id, nombre: f.nombre, tipo: f.tipo ?? TIPOS[f.clase], sitio: f.sitio, soloSocios: f.soloSocios ?? false,
  ciudad: findCity(vendeEn(f, 'bogota') ? 'bogota' : f.ciudades![0]),
}));

export const tiendasEn = (ciudad: string): Tienda[] => TIENDAS.filter((t) => vendeEn(fichaDe(t.id), ciudad));

export const fichaDe = (id: string): FichaTienda => FICHAS.find((f) => f.id === id)!;

/** Cuántas por fila en celular, sin dejar una sola en la última. */
export const porFila = (n: number): number => [5, 4, 3].find((c) => n % c !== 1) ?? 5;

export interface Ficha {
  nombre: string;
  imagen: string | null;
  precio: number;
  /** Precio anterior que anuncia la tienda. */
  antes: number | null;
  descuento: number;
  /** Página de producto, o la tienda si no hay código de barras. */
  enlace: string;
  externo: boolean;
  /** La siguiente tienda más barata con el mismo código de barras. */
  otra?: { nombre: string; precio: number };
}

export interface ResumenTienda {
  productos: number;
  /** Con el mismo código de barras en otra tienda: en cuántos gana, empata o pierde. */
  comparables: number;
  gana: number;
  empata: number;
  masBarata: Ficha[];
  rebajas: Ficha[];
  /** Sin rebajas anunciadas se muestra una selección del surtido. */
  seleccion: Ficha[];
  colecciones: { slug: string; titulo: string; cuenta: number }[];
}

export interface ResumenTiendas {
  fecha: string;
  tiendas: Record<string, ResumenTienda>;
}

export interface FilaGuardada {
  slug: string;
  title: string;
  offers: Offer[];
  refreshed_at: string;
}

const POR_SECCION = 12;
/** Más del triple suele ser un saldo o un error de la tienda, igual que en las categorías. */
const DIFERENCIA_MAX = 3;
/** Por encima, el «antes» no es creíble. */
const DESCUENTO_MAX = 70;
const semillas = new Map(SEEDS.map((s) => [seedSlug(s), s]));

interface Producto { oferta: Offer; coleccion: string }

const claveDe = (o: Offer) => eanValido(o.ean) ?? o.url;
const descuentoDe = (o: Offer) =>
  o.list_price && o.list_price > o.price ? Math.round((100 * (o.list_price - o.price)) / o.list_price) : 0;

/** Los mejores, sin que una sola colección llene la sección: primero uno de cada una. */
function variados(lista: Producto[]): Offer[] {
  const vueltas = new Map<string, number>();
  return lista
    .map((p, orden) => {
      const vuelta = vueltas.get(p.coleccion) ?? 0;
      vueltas.set(p.coleccion, vuelta + 1);
      return { oferta: p.oferta, vuelta, orden };
    })
    .sort((a, b) => a.vuelta - b.vuelta || a.orden - b.orden)
    .slice(0, POR_SECCION)
    .map((p) => p.oferta);
}

/** `ciudad` va en los enlaces a producto cuando no es Bogotá: allí puede no venderse. */
export function resumirTiendas(filas: FilaGuardada[], ciudad?: string): ResumenTiendas {
  // Una oferta por tienda y producto: el mismo artículo sale en «Leche» y en «Leche entera».
  const porTienda = new Map<string, Map<string, Producto>>();
  const porEan = new Map<string, Map<string, Offer>>();
  const colecciones = new Map<string, ResumenTienda['colecciones']>();

  for (const fila of filas) {
    const semilla = semillas.get(fila.slug);
    const cuenta = new Map<string, number>();
    for (const oferta of fila.offers) {
      // Sin esto, lo más rebajado de «Celular» son estuches.
      if (!(oferta.price > 0) || (semilla && !isProduct(semilla, oferta))) continue;
      cuenta.set(oferta.store_id, (cuenta.get(oferta.store_id) ?? 0) + 1);
      const productos = porTienda.get(oferta.store_id) ?? new Map<string, Producto>();
      porTienda.set(oferta.store_id, productos);
      const clave = claveDe(oferta);
      const previo = productos.get(clave);
      if (!previo || oferta.price < previo.oferta.price) {
        productos.set(clave, { oferta, coleccion: previo?.coleccion ?? fila.slug });
      }
      const ean = eanValido(oferta.ean);
      if (!ean) continue;
      const tiendas = porEan.get(ean) ?? new Map<string, Offer>();
      porEan.set(ean, tiendas);
      const vista = tiendas.get(oferta.store_id);
      if (!vista || oferta.price < vista.price) tiendas.set(oferta.store_id, oferta);
    }
    for (const [tienda, n] of cuenta) {
      const lista = colecciones.get(tienda) ?? [];
      colecciones.set(tienda, lista);
      if (n >= 3) lista.push({ slug: fila.slug, titulo: fila.title, cuenta: n });
    }
  }

  const tiendas: Record<string, ResumenTienda> = {};
  for (const { id } of TIENDAS) {
    const productos = [...(porTienda.get(id)?.values() ?? [])];
    let comparables = 0;
    let empata = 0;
    let gana = 0;
    const ganados: (Producto & { rival: Offer; ahorro: number })[] = [];
    for (const p of productos) {
      const ean = eanValido(p.oferta.ean);
      const rivales = ean ? [...porEan.get(ean)!.values()].filter((o) => o.store_id !== id) : [];
      if (rivales.length === 0) continue;
      comparables++;
      const rival = rivales.reduce((a, b) => (b.price < a.price ? b : a));
      if (p.oferta.price === rival.price) empata++;
      if (p.oferta.price >= rival.price) continue;
      gana++;
      if (rival.price <= p.oferta.price * DIFERENCIA_MAX) {
        ganados.push({ ...p, rival, ahorro: 1 - p.oferta.price / rival.price });
      }
    }
    ganados.sort((a, b) => b.ahorro - a.ahorro);
    const rivalDe = new Map(ganados.map((g) => [g.oferta, g.rival]));

    const ficha = (o: Offer): Ficha => {
      const producto = enlaceProducto(o.ean, o.name, ciudad);
      const rival = rivalDe.get(o);
      const descuento = descuentoDe(o);
      const creible = descuento > 0 && descuento <= DESCUENTO_MAX;
      return {
        nombre: o.name, imagen: o.image, precio: o.price,
        antes: creible ? o.list_price : null, descuento: creible ? descuento : 0,
        enlace: producto ?? o.url, externo: !producto,
        otra: rival && { nombre: rival.store_name, precio: rival.price },
      };
    };

    const masBarata = variados(ganados);
    const mostrados = new Set(masBarata);
    const rebajados = productos
      .filter((p) => !mostrados.has(p.oferta) && descuentoDe(p.oferta) >= 5 && descuentoDe(p.oferta) <= DESCUENTO_MAX)
      .sort((a, b) => descuentoDe(b.oferta) - descuentoDe(a.oferta));
    const rebajas = variados(rebajados);

    tiendas[id] = {
      productos: productos.length, comparables, gana, empata,
      masBarata: masBarata.map(ficha),
      rebajas: rebajas.map((o) => ({ ...ficha(o), otra: undefined })),
      seleccion: rebajas.length > 0 ? [] : variados(productos.filter((p) => !mostrados.has(p.oferta))).map(ficha),
      colecciones: (colecciones.get(id) ?? []).sort((a, b) => a.titulo.localeCompare(b.titulo, 'es')),
    };
  }

  const fecha = filas.reduce((min, f) => (f.refreshed_at < min ? f.refreshed_at : min), filas[0]?.refreshed_at ?? '');
  return { fecha, tiendas };
}

const num = (n: number) => n.toLocaleString('es-CO');

export function contenidoTienda(tienda: Tienda, r: ResumenTienda | null, fecha: string | null): ContenidoSeo {
  const { nombre, id } = tienda;
  const texto = fichaDe(id);
  const tarjeta = STORE_CARD_NAMES[id];
  const parrafos = [texto.intro];
  const faqs = [{ question: texto.pregunta[0], answer: texto.pregunta[1] }];

  if (r && fecha && r.comparables >= 10) {
    const pierde = r.comparables - r.gana - r.empata;
    const mejor = r.masBarata[0];
    faqs.unshift({
      question: `¿${nombre} es más barata que las otras tiendas?`,
      answer:
        `Depende del producto. El ${fecha}, en ${tienda.ciudad.name}, comparamos ${num(r.comparables)} productos de ${nombre} con el mismo código de barras en otra tienda: ` +
        `tuvo el precio más bajo en ${num(r.gana)}, empató en ${num(r.empata)} y otra tienda fue más barata en ${num(pierde)}.` +
        (mejor?.otra ? ` Por ejemplo, ${mejor.nombre} costaba ${cop(mejor.precio)} en ${nombre} y ${cop(mejor.otra.precio)} en ${mejor.otra.nombre}.` : ''),
    });
  }
  faqs.push(
    tarjeta
      ? { question: `¿Necesito la ${tarjeta} para tener estos precios?`, answer: `No para los que se comparan aquí: son los que ${nombre} cobra con cualquier medio de pago. Cuando hay un precio menor con la ${tarjeta}, el buscador lo muestra aparte.` }
      : { question: `¿${nombre} tiene un precio especial con tarjeta?`, answer: `En los precios que consultamos, ${nombre} no publica uno aparte. Lo que ves es el precio normal.` },
    { question: `¿Puedo comprar en ${nombre} desde Mercado Lista?`, answer: `No. Mercado Lista es un comparador independiente: te muestra el precio y te lleva al sitio de ${nombre}, donde se hacen la compra, el envío y los reclamos.` },
    PREGUNTA_PRECIOS,
  );

  return {
    titulo: `Cómo comparar precios en ${nombre}`, tema: nombre, parrafos,
    consejos: texto.consejos.map(([titulo, t]) => ({ titulo, texto: t })), faqs,
  };
}

// La respuesta pesa unos 7 MB: se pide una vez por hora y solo se conserva el resumen.
const HORA = 3_600_000;
let memoria: { vence: number; datos: Promise<ResumenTiendas | null> } | null = null;
let ultimo: ResumenTiendas | null = null;

async function leer(): Promise<ResumenTiendas | null> {
  const config = cacheConfig();
  if (!config) return null;
  const res = await fetch(
    `${config.url}/rest/v1/search_pages?city=eq.bogota&indexable=is.true&order=slug&limit=1000&select=slug,title,offers,refreshed_at`,
    { headers: { apikey: config.key, Authorization: `Bearer ${config.key}` }, signal: AbortSignal.timeout(10_000) },
  );
  if (!res.ok) throw new Error(String(res.status));
  const filas = (await res.json()) as FilaGuardada[];
  return filas.length > 0 ? resumirTiendas(filas) : null;
}

/** null si no hay precios guardados; si la base falla, lo último que se leyó. */
export function resumenTiendas(): Promise<ResumenTiendas | null> {
  if (memoria && memoria.vence > Date.now()) return memoria.datos;
  const entrada = { vence: Date.now() + HORA, datos: Promise.resolve(ultimo) };
  entrada.datos = leer().then(
    (r) => (ultimo = r ?? ultimo),
    (err) => {
      console.error('Tiendas: no se leyeron los precios guardados:', err instanceof Error ? err.message : err);
      entrada.vence = Date.now() + 60_000;
      return ultimo;
    },
  );
  memoria = entrada;
  return entrada.datos;
}

// Lo que se busca en la tienda que no está en lo guardado.
export const MUESTRA: Record<FichaTienda['clase'], string[]> = {
  supermercado: ['Leche', 'Huevos', 'Arroz', 'Aceite', 'Café', 'Pasta', 'Atún', 'Azúcar', 'Pan tajado', 'Queso', 'Detergente', 'Papel higiénico', 'Shampoo', 'Pañales'],
  tecnologia: ['Celular', 'Televisor 55 pulgadas', 'Portátil', 'Audífonos inalámbricos', 'Nevera', 'Lavadora', 'Smartwatch', 'Freidora de aire'],
  hogar: ['Nevera', 'Lavadora', 'Freidora de aire', 'Licuadora', 'Ventilador', 'Aspiradora', 'Microondas', 'Olla arrocera'],
};
interface Muestra { medido_en: string; datos: ResumenTiendas | null }

/** Busca la muestra en la tienda y, si publica códigos de barras, en las de su clase que venden en la misma ciudad. */
export async function leerMuestra(tienda: Tienda, pausa = 300): Promise<Muestra> {
  const { clase, sinCodigoDeBarras } = fichaDe(tienda.id);
  const entra = (id: string) => id === tienda.id || (!sinCodigoDeBarras && fichaDe(id).clase === clase);
  const medido_en = new Date().toISOString();
  const filas: FilaGuardada[] = [];
  for (const nombre of MUESTRA[clase]) {
    const semilla = SEEDS.find((s) => s.name === nombre);
    if (!semilla) continue;
    const halladas = await searchStores(semilla.queries[0], tienda.ciudad, 24, entra);
    filas.push({ slug: seedSlug(semilla), title: nombre, offers: halladas.flatMap((h) => h.offers), refreshed_at: medido_en });
    // Una tras otra y con pausa: varias a la vez hacen que las tiendas respondan con error 500.
    await new Promise((r) => setTimeout(r, pausa));
  }
  const datos = resumirTiendas(filas, tienda.ciudad.id);
  if (!datos.tiendas[tienda.id].productos) throw new Error('la tienda no devolvió productos');
  return { medido_en, datos };
}

const muestras = new Map(TIENDAS.map((t) => [
  t.id,
  copiaDiaria<Muestra>(`la muestra de ${t.nombre}`, { medido_en: new Date(0).toISOString(), datos: null }, () => leerMuestra(t)),
]));

/** Lo que muestra su página. La primera visita tras publicar puede salir sin productos mientras se lee la muestra. */
export async function resumenDe(tienda: Tienda): Promise<{ fecha: string; resumen: ResumenTienda } | null> {
  const enBogota = tienda.ciudad.id === 'bogota';
  let datos = enBogota ? await resumenTiendas() : null;
  // Sin nada guardado de ninguna tienda la base está caída: no se consulta a las tiendas por eso.
  if (!enBogota || (datos && !datos.tiendas[tienda.id].productos)) datos = (await muestras.get(tienda.id)!())?.datos ?? null;
  return datos && { fecha: datos.fecha, resumen: datos.tiendas[tienda.id] };
}
