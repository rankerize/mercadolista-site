import { expect, it } from 'vitest';
import { mezclarOfertas, rebaja } from '../src/lib/ofertasHome';

const p = (ean: string, min: number, max: number) => ({
  ean, nombre: `n${ean}`, imagen: 'i', precios: [min, max].map((precio, i) => ({ tienda: `t${i}`, nombre: `T${i}`, precio, url: 'u' })),
});

it('alterna los grupos, sin repetidos ni diferencias insignificantes', () => {
  const orden = mezclarOfertas([[p('12', 80, 100), p('11', 70, 100)], [p('011', 80, 100), p('21', 96, 100), p('22', 50, 100)]]);
  expect(orden.map((o) => o.ean)).toEqual(['11', '22', '12']);
  expect(mezclarOfertas([])).toEqual([]);
  // Nunca se anuncia más de lo que es.
  expect(rebaja(p('1', 661, 1000))).toBe(33);
});
