import { describe, expect, it } from 'vitest';
import { pertinente } from '../src/lib/pertinencia';
import { detectBrand } from '../src/lib/marcas';

const sirve = (query: string, name: string, brand: string | null = null) => pertinente(query, { name, brand });

describe('pertinente', () => {
  const tv = 'Televisor 55 pulgadas 4K';

  it('deja los televisores del tamaño pedido', () => {
    expect(sirve(tv, 'TV SAMSUNG 55" Pulgadas 55QN70H 4K-UHD')).toBe(true);
    expect(sirve(tv, 'Smart TV TCL 55 Pulgadas 4K con soporte')).toBe(true);
    expect(sirve(tv, 'Televisor Samsung 50 Pulgadas 4K')).toBe(false);
  });

  it('quita muebles y accesorios para televisor', () => {
    for (const name of [
      'Panel TV 55 Pulgadas Beijing', 'Mesa Rack de TV 55 Pulgadas Noah', 'Mueble para Tv de 55 Pulgadas',
      'Soporte TV 55 pulgadas', 'TV Box 4K 55',
    ]) expect(sirve(tv, name), name).toBe(false);
    expect(sirve('mueble tv 55', 'Mueble para Tv de 55 Pulgadas')).toBe(true);
  });

  it('quita reacondicionados salvo que se pidan', () => {
    const name = 'TV reacondicionado CHALLENGER 55" 4K';
    expect(sirve(tv, name)).toBe(false);
    expect(sirve('televisor 55 reacondicionado', name)).toBe(true);
  });

  it('respeta la marca escrita', () => {
    expect(sirve('tv samsung 55 4k', 'Televisor Caixun 55" 4K', 'CAIXUN')).toBe(false);
    expect(sirve('tv samsung 55 4k', 'Televisor 55" Crystal 4K', 'SAMSUNG')).toBe(true);
  });
});

describe('detectBrand', () => {
  it('no confunde «pulgadas» con LG', () => {
    expect(detectBrand('Mueble 55 Pulgadas')).toBe('Otras marcas');
    expect(detectBrand('Televisor LG 55 Pulgadas')).toBe('LG');
  });
});
