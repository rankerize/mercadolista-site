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

export interface OfertaTienda {
  producto: OfertaHome;
  /** La tienda por la que sale: la más barata (o una de las que empatan). */
  gana: PrecioTienda;
}

/**
 * La mejor oferta de cada tienda y, si no completan el cupo, las siguientes mejores. Sin repetir producto.
 * Más del triple entre tiendas suele ser un error de una de ellas.
 */
export function mejoresPorTienda(productos: OfertaHome[], cuantas = 10): OfertaTienda[] {
  const sirven = productos
    .filter((p) => rebaja(p) >= MINIMO && p.precios.at(-1)!.precio <= p.precios[0].precio * 3)
    .sort((a, b) => rebaja(b) - rebaja(a) || a.nombre.localeCompare(b.nombre));
  const vistos = new Set<string>();
  const elegidas: OfertaTienda[] = [];
  const tomar = (producto: OfertaHome, gana: PrecioTienda) => {
    vistos.add(claveEan(producto.ean) || producto.nombre);
    elegidas.push({ producto, gana });
  };
  const libre = (p: OfertaHome) => !vistos.has(claveEan(p.ean) || p.nombre);
  const ganadoras = (p: OfertaHome) => p.precios.filter((o) => o.precio === p.precios[0].precio);

  for (const tienda of new Set(sirven.flatMap((p) => ganadoras(p).map((o) => o.tienda)))) {
    const producto = sirven.find((p) => libre(p) && ganadoras(p).some((o) => o.tienda === tienda));
    if (producto && elegidas.length < cuantas) tomar(producto, ganadoras(producto).find((o) => o.tienda === tienda)!);
  }
  for (const producto of sirven) {
    if (elegidas.length >= cuantas) break;
    if (libre(producto)) tomar(producto, producto.precios[0]);
  }
  return elegidas.sort((a, b) => rebaja(b.producto) - rebaja(a.producto));
}
