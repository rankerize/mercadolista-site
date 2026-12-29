// Listado de productos de /tiendas/{tienda}, página por página y ya filtrado.
// Las tiendas copiadas cada noche salen completas del catálogo propio; las demás, y cualquiera si el
// catálogo falla, de los precios guardados del día o de la muestra diaria de la tienda (`resumenDe`).
import { catalogoDisponible, consultar, PLP_POR_PAGINA, RANGOS, TIENDAS_COPIADAS, vista, type FiltrosPlp, type OfertaVista } from './catalogoPlp';
import { findCity } from './cities';
import { getCategoryEmoji, getCollectionNode } from './collectionTaxonomy';
import { resumenDe, TIENDAS, type ProductoTienda } from './tiendas';

/** «ahorro»: primero donde esta tienda es la más barata; entre esos, lo que venden más tiendas y donde más se ahorra. */
export const ORDEN_TIENDA = 'ahorro';
export const ORDENES_TIENDA = [ORDEN_TIENDA, 'price-asc', 'price-desc', 'discount-desc', 'name-asc'] as const;
// El catálogo copiado es de Bogotá.
const CIUDAD = findCity('bogota');

export interface FiltrosTienda extends FiltrosPlp {
  /** Categoría abierta: su ruta en el árbol o, en las tiendas sin copiar, una búsqueda guardada («leche»). */
  seccion?: string;
}

export interface PaginaTienda {
  offers: OfertaVista[];
  total: number;
  stores: [];
  brands: { nombre: string; cuenta: number }[];
  /** Para navegar: las categorías que siguen a la que está abierta, con lo que hay en esta tienda. */
  categorias: { seccion: string; nombre: string; emoji: string; cuenta: number }[];
  seccion?: string;
  /** De la tienda a la categoría abierta. */
  camino: { seccion: string; nombre: string }[];
  verdict: null;
  fecha: string | null;
  vivoListo: true;
}

const FIJO = { stores: [] as [], verdict: null, vivoListo: true as const };

async function delCatalogo(tienda: string, f: FiltrosTienda): Promise<PaginaTienda | null> {
  if (!TIENDAS_COPIADAS.has(tienda) || !catalogoDisponible(CIUDAD)) return null;
  const abierta = f.seccion ? getCollectionNode(f.seccion) : undefined;
  if (f.seccion && abierta?.slugPath !== f.seccion) return null;
  const [min, max] = RANGOS[f.rango ?? ''] ?? [null, null];
  try {
    const data = await consultar({
      p_tienda: tienda, p_ciudad: CIUDAD.id, p_categoria: abierta?.id ?? null, p_marcas: f.marcas ?? [],
      p_min: min, p_max: max, p_descuento: f.descuento ?? false,
      p_orden: f.orden ?? ORDEN_TIENDA, p_pagina: f.pagina ?? 1, p_por_pagina: PLP_POR_PAGINA,
    }, 'catalogo_tienda');
    if (!data.copiados) return null;
    const partes = abierta?.slugPath.split('/') ?? [];
    return {
      ...FIJO, offers: data.productos.map(vista), total: data.total, brands: data.marcas, fecha: data.fecha, seccion: abierta?.slugPath,
      categorias: data.categorias.flatMap((c: { id: string; cuenta: number }) => {
        const n = getCollectionNode(c.id);
        return n ? [{ seccion: n.slugPath, nombre: n.name, emoji: (n.level === 1 && n.icono) || getCategoryEmoji(n.name, n.rootSlug), cuenta: c.cuenta }] : [];
      }),
      camino: partes.map((_, i) => getCollectionNode(partes.slice(0, i + 1).join('/'))!).map((n) => ({ seccion: n.slugPath, nombre: n.name })),
    };
  } catch (err) {
    console.error('Catálogo de la tienda no disponible:', err instanceof Error ? err.message : err);
    return null;
  }
}

const descuento = (p: ProductoTienda) => (p.list_price ? Math.round((100 * (p.list_price - p.price)) / p.list_price) : 0);

/** Los mismos filtros y órdenes que `catalogo_tienda`, sobre una lista en memoria. */
export function filtrarTienda(lista: ProductoTienda[], f: FiltrosTienda = {}): Pick<PaginaTienda, 'offers' | 'total' | 'brands'> {
  const cuentas = new Map<string, { nombre: string; cuenta: number }>();
  for (const { brand } of lista) {
    const marca = cuentas.get(brand.toLowerCase()) ?? { nombre: brand, cuenta: 0 };
    marca.cuenta++;
    cuentas.set(brand.toLowerCase(), marca);
  }
  const brands = [...cuentas.values()].sort((a, b) => b.cuenta - a.cuenta || a.nombre.localeCompare(b.nombre, 'es')).slice(0, 40);

  const marcas = new Set((f.marcas ?? []).map((m) => m.toLowerCase()));
  const [min, max] = RANGOS[f.rango ?? ''] ?? [null, null];
  const clave: Record<string, (p: ProductoTienda) => number> = {
    'price-asc': (p) => p.price, 'price-desc': (p) => -p.price, 'discount-desc': (p) => -descuento(p), 'name-asc': () => 0,
    [ORDEN_TIENDA]: (p) => (p.ahorro > 0 ? 0 : 1),
  };
  const orden = f.orden ?? ORDEN_TIENDA;
  const primero = clave[orden] ?? clave[ORDEN_TIENDA];
  const elegidos = lista
    .filter((p) =>
      (marcas.size === 0 || marcas.has(p.brand.toLowerCase())) &&
      (min === null || p.price >= min) && (max === null || p.price <= max) &&
      (!f.descuento || descuento(p) > 0))
    .sort((a, b) =>
      primero(a) - primero(b) ||
      (orden === ORDEN_TIENDA ? b.others.length - a.others.length || b.ahorro - a.ahorro || descuento(b) - descuento(a) : 0) ||
      a.name.localeCompare(b.name, 'es'));
  const desde = ((f.pagina ?? 1) - 1) * PLP_POR_PAGINA;
  return { offers: elegidos.slice(desde, desde + PLP_POR_PAGINA), total: elegidos.length, brands };
}

/** null si no hay catálogo ni precios guardados, o si la tienda no tiene esa categoría. */
export async function paginaTienda(tienda: string, filtros: FiltrosTienda = {}): Promise<PaginaTienda | null> {
  const copiada = await delCatalogo(tienda, filtros);
  if (copiada) return copiada;
  const conocida = TIENDAS.find((t) => t.id === tienda);
  const datos = conocida ? await resumenDe(conocida) : null;
  const guardada = datos?.resumen;
  if (!datos || !guardada?.lista.length) return null;
  const { seccion } = filtros;
  const tema = guardada.colecciones.find((c) => c.slug === seccion);
  if (seccion && !tema) return null;
  return {
    ...FIJO, ...filtrarTienda(seccion ? guardada.lista.filter((p) => p.temas.includes(seccion)) : guardada.lista, filtros),
    fecha: datos.fecha, seccion,
    categorias: guardada.colecciones.map((c) => ({ seccion: c.slug, nombre: c.titulo, emoji: getCategoryEmoji(c.titulo), cuenta: c.cuenta })),
    camino: tema ? [{ seccion: tema.slug, nombre: tema.titulo }] : [],
  };
}
