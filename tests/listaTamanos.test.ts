import { describe, expect, it } from 'vitest';
import { buildListReport, makeItem } from '../src/lib/shopping';
import { DEFAULT_CITY } from '../src/lib/cities';
import type { StoreOutcome } from '../src/lib/types';

const tienda = (id: string, ...ofertas: [string, number][]) =>
  ({
    store_id: id,
    store_name: id,
    kind: 'supermercado',
    offers: ofertas.map(([name, price]) => ({ store_id: id, store_name: id, name, price, brand: null, url: name })),
  }) as unknown as StoreOutcome;

const cotizar = (...tiendas: StoreOutcome[]) =>
  buildListReport([makeItem('leche entera', 'TODAS', 'mililitros', 1000)], [tiendas], DEFAULT_CITY);

describe('tamaños parecidos en la lista', () => {
  it('usa 900 ml si la tienda no tiene 1000, y lo señala', () => {
    const r = cotizar(tienda('d1', ['Leche Entera 900 Ml', 3150]), tienda('exito', ['Leche Entera 1000 Ml', 4000]));
    expect(r.items[0].winner.store_id).toBe('exito');
    expect(r.single_store.find((s: any) => s.store_id === 'd1')).toMatchObject({ total: 3150, approx: ['leche entera'] });
    expect(r.items[0].options[0].approx).toBe(true);
    expect(r.single_store.find((s: any) => s.store_id === 'd1').items).toMatchObject([
      { item: 'leche entera', name: 'Leche Entera 900 Ml', total: 3150, approx: true },
    ]);
    expect(r.best_single_store.store_id).toBe('exito');
  });

  it('no mezcla tamaños en una tienda que sí tiene el exacto', () => {
    const r = cotizar(tienda('d1', ['Leche Entera 900 Ml', 3000], ['Leche Entera 1000 Ml', 3900]));
    expect(r.items[0].winner).toMatchObject({ total: 3900, approx: false });
    expect(r.items[0].options).toHaveLength(0);
  });

  it('sin ningún exacto gana el menor precio por unidad', () => {
    const r = cotizar(tienda('d1', ['Leche Entera 900 Ml', 3150]), tienda('exito', ['Leche Entera 1100 Ml', 3300]));
    expect(r.items[0].winner.store_id).toBe('exito');
    expect(r.items[0].detail).toMatch(/Tamaño parecido/);
  });

  it('más de 10 % de diferencia no cuenta', () => {
    expect(cotizar(tienda('d1', ['Leche Entera 200 Ml', 1250])).found).toBe(0);
  });
});
