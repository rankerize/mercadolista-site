import { describe, expect, it } from 'vitest';
import { sinMarcaHomonima } from '../src/lib/ranking';
import type { Offer } from '../src/lib/types';

const oferta = (name: string, brand: string | null) => ({ name, brand }) as Offer;
const nombres = (q: string, o: Offer[]) => sinMarcaHomonima(q, o).map((x) => x.name);

const panes = [
  oferta('PAN TAJADO DE MANTEQUILLA 450G', 'Comapan'),
  oferta('Pan SERVIPAN ECONOMICO (380 gr)', 'SERVIPAN'),
  oferta('Harina Maiz Blanco X 500 Gramos', 'PAN'),
  oferta('ATUN P.A.N. ACEITE TROZOS 150G', 'P.A.N.'),
  oferta('Pastas PAN spaghetti (250 gr)', 'Pan'),
];

describe('marca que se llama como lo buscado', () => {
  it('quita la harina, la pasta y el atún P.A.N. al buscar pan', () => {
    for (const q of ['pan', 'Pan empacado', 'panes']) {
      expect(nombres(q, panes)).toEqual(['PAN TAJADO DE MANTEQUILLA 450G', 'Pan SERVIPAN ECONOMICO (380 gr)']);
    }
  });

  it('no toca la búsqueda si se pide otro producto de esa marca', () => {
    expect(nombres('harina pan', panes)).toHaveLength(5);
  });

  it('no toca una búsqueda por marca', () => {
    const diana = [oferta('Arroz Diana 500g', 'Diana'), oferta('Aceite Diana 1L', 'Diana')];
    expect(nombres('diana', diana)).toHaveLength(2);
  });
});
