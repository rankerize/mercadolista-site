// Productos del carrusel de la portada: los que el inicio ya compara, sin consultas nuevas a las tiendas.
import { claveEan, type PrecioTienda } from './homePrecios';

export interface OfertaHome {
  /** Sin código, la dirección se arma con la tienda más barata. */
  ean?: string;
  nombre: string;
  imagen: string;
  precios: PrecioTienda[];
}

/** «$847 menos» en un televisor de un millón no le sirve a nadie. */
const DIFERENCIA_MINIMA = 0.02;

const vale = ({ precios }: OfertaHome) =>
  precios.length > 1 && precios.at(-1)!.precio - precios[0].precio >= precios.at(-1)!.precio * DIFERENCIA_MINIMA;

/** Uno de cada grupo por turno, para que no salgan seguidos los de la misma categoría. Sin repetidos. */
export function mezclarOfertas(grupos: OfertaHome[][]): OfertaHome[] {
  const vistos = new Set<string>();
  const listas = grupos.map((g) =>
    g.filter((p) => {
      const clave = claveEan(p.ean) || p.nombre;
      if (!vale(p) || vistos.has(clave)) return false;
      vistos.add(clave);
      return true;
    })
  );
  return Array.from({ length: Math.max(0, ...listas.map((l) => l.length)) }, (_, i) => listas.flatMap((l) => l[i] ?? [])).flat();
}
