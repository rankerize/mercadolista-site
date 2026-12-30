import { expect, it } from 'vitest';
import { mezclarOfertas } from '../src/lib/ofertasHome';

const p = (ean: string, min: number, max: number) => ({
  ean, nombre: `n${ean}`, imagen: 'i', precios: [min, max].map((precio, i) => ({ tienda: `t${i}`, nombre: `T${i}`, precio, url: 'u' })),
});

it('alterna los grupos, sin repetidos ni diferencias insignificantes', () => {
  const orden = mezclarOfertas([[p('11', 80, 100), p('12', 80, 100)], [p('011', 80, 100), p('21', 99, 100), p('22', 50, 100)]]);
  expect(orden.map((o) => o.ean)).toEqual(['11', '22', '12']);
  expect(mezclarOfertas([])).toEqual([]);
});
