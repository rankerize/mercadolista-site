// Ciudades con precios propios en el inicio. Las demás ven los de Bogotá, y la página lo dice.
import medellin from '../data/home-medellin.json';
import cali from '../data/home-cali.json';
import barranquilla from '../data/home-barranquilla.json';
import { copiaDiaria } from './copiaDiaria';

export const CIUDADES_HOME = ['bogota', 'medellin', 'cali', 'barranquilla'] as const;
export type CiudadHome = (typeof CIUDADES_HOME)[number];
type Bloque = 'precios' | 'portales' | 'vitrinas' | 'basicos';

export const ciudadHome = (id: string | undefined): CiudadHome => CIUDADES_HOME.find((c) => c === id) ?? 'bogota';

const INICIALES: Record<Exclude<CiudadHome, 'bogota'>, Record<Bloque, unknown>> = { medellin, cali, barranquilla };

/** Una copia diaria por ciudad. Solo se renuevan las ciudades que alguien visita. */
export function copiaPorCiudad<T extends { medido_en: string }>(
  nombre: string,
  bloque: Bloque,
  bogota: T,
  consultar: (ciudad: CiudadHome, previa: T) => Promise<T>,
) {
  const copias = new Map(
    CIUDADES_HOME.map((c) => [
      c,
      copiaDiaria(`${nombre} de ${c}`, c === 'bogota' ? bogota : (INICIALES[c][bloque] as T), (previa) => consultar(c, previa), { adelantar: true }),
    ]),
  );
  return (ciudad: CiudadHome) => copias.get(ciudad)!();
}
