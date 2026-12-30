// Productos del carrusel de la portada: los que el inicio ya compara, sin consultas nuevas a las tiendas.
import { claveEan, type PrecioTienda } from './homePrecios';

export interface OfertaHome {
  /** Sin código, la dirección se arma con la tienda más barata. */
  ean?: string;
  nombre: string;
  imagen: string;
  precios: PrecioTienda[];
}

/** Para llamarla oferta, tiene que costar al menos 5 % menos que en la tienda más cara. */
const MINIMO = 5;

/** Cuánto menos cuesta en la tienda más barata que en la más cara, en porcentaje. Se redondea hacia abajo. */
export const rebaja = ({ precios }: Pick<OfertaHome, 'precios'>): number =>
  precios.length > 1 ? Math.floor((1 - precios[0].precio / precios.at(-1)!.precio) * 100) : 0;

/** Uno de cada grupo por turno, para que no salgan seguidos los de la misma categoría. Primero las mayores rebajas, sin repetidos. */
export function mezclarOfertas(grupos: OfertaHome[][]): OfertaHome[] {
  const vistos = new Set<string>();
  const listas = grupos.map((g) =>
    g.filter((p) => {
      const clave = claveEan(p.ean) || p.nombre;
      if (rebaja(p) < MINIMO || vistos.has(clave)) return false;
      vistos.add(clave);
      return true;
    }).sort((a, b) => rebaja(b) - rebaja(a))
  );
  return Array.from({ length: Math.max(0, ...listas.map((l) => l.length)) }, (_, i) => listas.flatMap((l) => l[i] ?? [])).flat();
}
