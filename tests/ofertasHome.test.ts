import { describe, expect, it } from 'vitest';
import { mezclarOfertas, rebaja, mejoresPorTienda } from '../src/lib/ofertasHome';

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

describe('ofertas de la semana', () => {
  const p = (nombre: string, ...precios: [string, number][]) => ({
    nombre, imagen: 'x', precios: precios.map(([tienda, precio]) => ({ tienda, nombre: tienda, precio, url: tienda })),
  });

  it('pone una por tienda y completa con las siguientes mejores', () => {
    const r = mejoresPorTienda([
      p('a', ['exito', 50], ['jumbo', 100]),
      p('b', ['exito', 60], ['jumbo', 100]),
      p('c', ['d1', 90], ['exito', 100]),
    ], 3);
    expect(r.map((o) => [o.producto.nombre, o.gana.tienda])).toEqual([['a', 'exito'], ['b', 'exito'], ['c', 'd1']]);
  });

  it('respeta el cupo, el empate y descarta diferencias que no sirven', () => {
    const r = mejoresPorTienda([
      p('empate', ['exito', 50], ['carulla', 50], ['jumbo', 100]),
      p('casi igual', ['olimpica', 99], ['jumbo', 100]),
      p('error', ['easy', 10], ['jumbo', 100]),
    ]);
    expect(r.map((o) => o.producto.nombre)).toEqual(['empate']);
    expect(mejoresPorTienda([p('a', ['exito', 50], ['jumbo', 100]), p('b', ['d1', 50], ['jumbo', 100])], 1)).toHaveLength(1);
  });
});
