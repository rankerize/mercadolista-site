// Distintivo de cada tienda: su inicial con los colores de su marca. No usamos sus logos.
export interface Sello { letra: string; fondo: string; texto: string }

export const SELLOS: Record<string, Sello> = {
  exito: { letra: 'É', fondo: '#fce40b', texto: '#1a1a1a' },
  carulla: { letra: 'C', fondo: '#8dc739', texto: '#14300a' },
  jumbo: { letra: 'J', fondo: '#0a8920', texto: '#ffffff' },
  olimpica: { letra: 'O', fondo: '#e2000b', texto: '#ffffff' },
  d1: { letra: 'D1', fondo: '#e2000f', texto: '#fff27a' },
  easy: { letra: 'e', fondo: '#d8141c', texto: '#ffffff' },
  alkosto: { letra: 'A', fondo: '#e95e27', texto: '#1a0a03' },
  ktronix: { letra: 'K', fondo: '#003780', texto: '#ffffff' },
  megatiendas: { letra: 'M', fondo: '#0a46b4', texto: '#ffffff' },
  euro: { letra: 'Eu', fondo: '#004b93', texto: '#ffdd00' },
  mercacentro: { letra: 'Mc', fondo: '#d71920', texto: '#ffffff' },
  mercaldas: { letra: 'Ml', fondo: '#ffd100', texto: '#1a1a1a' },
  larebaja: { letra: 'LR', fondo: '#d4000d', texto: '#ffffff' },
  locatel: { letra: 'L', fondo: '#007a33', texto: '#ffffff' },
  colsubsidio: { letra: 'Co', fondo: '#005fa3', texto: '#ffdd00' },
  pepeganga: { letra: 'PG', fondo: '#d40028', texto: '#ffffff' },
  homesentry: { letra: 'HS', fondo: '#1f4e79', texto: '#ffffff' },
  panamericana: { letra: 'P', fondo: '#f36f21', texto: '#1a0a00' },
  tugo: { letra: 'T', fondo: '#222222', texto: '#ffffff' },
  haceb: { letra: 'H', fondo: '#006d9e', texto: '#ffffff' },
  pricesmart: { letra: 'PS', fondo: '#00508f', texto: '#ffffff' },
  falabella: { letra: 'f', fondo: '#aad500', texto: '#1f2a00' },
};

const SIN_SELLO: Sello = { letra: '·', fondo: '#5e564c', texto: '#ffffff' };
export const selloDe = (tienda: string): Sello => SELLOS[tienda] ?? SIN_SELLO;
export const estiloSello = (tienda: string) => {
  const { fondo, texto } = selloDe(tienda);
  return `background:${fondo};color:${texto}`;
};
