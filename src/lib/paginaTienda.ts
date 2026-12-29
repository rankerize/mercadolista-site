// Páginas /tiendas/<id>: lo que ya consulta el inicio, visto desde una sola tienda.
import type { Basico } from './basicosHome';
import { pesos, tiendasEn, type PrecioTienda } from './homePrecios';
import { STORES } from './providers';

const ORDEN = ['exito', 'carulla', 'jumbo', 'olimpica', 'd1', 'alkosto', 'ktronix', 'falabella', 'easy'];
const VENDE: Record<string, string> = {
  exito: 'Mercado, tecnología y hogar',
  carulla: 'Mercado',
  jumbo: 'Mercado, tecnología y hogar',
  olimpica: 'Mercado, tecnología y hogar',
  d1: 'Mercado',
  alkosto: 'Tecnología y electrodomésticos',
  ktronix: 'Tecnología',
  falabella: 'Moda, tecnología y hogar',
  easy: 'Hogar y construcción',
};

export interface Tienda { id: string; nombre: string; vende: string; sitio: string }
export const TIENDAS: Tienda[] = ORDEN.map((id) => {
  const s = STORES.find((x) => x.id === id)!;
  return { id, nombre: s.name, vende: VENDE[id], sitio: s.site };
});

export interface Comparado {
  ean?: string;
  nombre: string;
  imagen: string;
  precio: number;
  url: string;
  /** Es el precio más bajo, solo o empatado. */
  gana: boolean;
  nota: string;
}

/** Cómo queda el precio de una tienda frente a las demás. null si no hay con quién comparar. */
export function frenteALasDemas(tienda: string, precios: PrecioTienda[]): Pick<Comparado, 'precio' | 'url' | 'gana' | 'nota'> | null {
  const propio = precios.find((p) => p.tienda === tienda);
  const otras = precios.filter((p) => p.tienda !== tienda).sort((a, b) => a.precio - b.precio);
  if (!propio || !otras.length) return null;
  const { precio, url } = propio;
  const mejor = otras[0].precio;
  const donde = tiendasEn(otras, mejor);
  if (precio < mejor) return { precio, url, gana: true, nota: `${pesos(mejor - precio)} menos que en ${donde}` };
  if (precio === mejor) return { precio, url, gana: true, nota: `Mismo precio en ${donde}` };
  return { precio, url, gana: false, nota: `${pesos(precio - mejor)} más que en ${donde}` };
}

/** Productos de la tienda que se pueden comparar: primero donde está más barata. */
export function comparadosDe(tienda: string, productos: { ean?: string; nombre: string; imagen: string; precios: PrecioTienda[] }[], max = 24): Comparado[] {
  const vistos = new Set<string>();
  return productos
    .flatMap(({ ean, nombre, imagen, precios }): Comparado[] => {
      const r = frenteALasDemas(tienda, precios);
      if (!r || vistos.has(ean ?? nombre)) return [];
      vistos.add(ean ?? nombre);
      return [{ ean, nombre, imagen, ...r }];
    })
    .sort((a, b) => Number(b.gana) - Number(a.gana))
    .slice(0, max);
}

/** Los básicos comparan tipo y tamaño: se muestra la marca que vende esta tienda. */
export function basicosDe(tienda: string, basicos: Basico[]): (Comparado & { tipo: string })[] {
  return basicos
    .flatMap((b) => {
      const propia = b.opciones.find((o) => o.tienda === tienda);
      const r = frenteALasDemas(tienda, b.opciones);
      return propia && r ? [{ tipo: `${b.nombre}, ${b.medida}`, ean: propia.ean, nombre: propia.producto, imagen: propia.imagen, ...r }] : [];
    })
    .sort((a, b) => Number(b.gana) - Number(a.gana));
}
