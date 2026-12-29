import { describe, expect, it } from 'vitest';
import { categoriaPorDefecto } from '../src/lib/collectionTaxonomy';
import { getSuggestions } from '../src/lib/suggestions';

const primeraCategoria = (q: string) => getSuggestions(q).find((s) => s.type === 'categoria')?.url;

describe('categoría al dar Enter', () => {
  it('«pan» lleva a pan empacado, no a pañuelos', () => {
    const url = '/categoria/alimentos-y-bebidas/panaderia-y-pasteleria/pan-empacado';
    expect(categoriaPorDefecto('pan')?.url).toBe(url);
    expect(primeraCategoria('Pan')).toBe(url);
  });

  it('es la misma que encabeza las sugerencias', () => {
    for (const q of ['arroz', 'leche', 'cafe', 'aceite', 'huevos', 'televisor']) {
      expect(categoriaPorDefecto(q)?.url).toBe(primeraCategoria(q));
    }
  });

  it('una búsqueda detallada se queda como búsqueda', () => {
    expect(categoriaPorDefecto('leche entera colanta 1100')).toBeNull();
    expect(categoriaPorDefecto('iphone 15 pro')).toBeNull();
  });
});
