// Distintivo de cada tienda, tomado de su ficha. Solo para el servidor: en el navegador, src/scripts/sellos.ts.
import { FICHAS, type Sello } from './fichasTiendas';

export const SELLOS: Record<string, Sello> = Object.fromEntries(FICHAS.map((f) => [f.id, f.sello]));

const SIN_SELLO: Sello = { letra: '·', fondo: '#5e564c', texto: '#ffffff' };
export const selloDe = (tienda: string): Sello => SELLOS[tienda] ?? SIN_SELLO;
export const estiloSello = (tienda: string) => {
  const { fondo, texto } = selloDe(tienda);
  return `background:${fondo};color:${texto}`;
};
