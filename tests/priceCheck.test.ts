import { describe, expect, it, vi } from 'vitest';
import { findOffer, lookupOffer, runChecks, urlKey, vtexLinkText, type CheckTarget } from '../src/lib/priceCheck';
import { lastCheck, priceChange } from '../src/lib/tracking';
import type { Offer } from '../src/lib/types';

const offer = (url: string, price: number, ean: string | null = null) =>
  ({ store_id: 'd1', store_name: 'D1', name: 'X', brand: null, price, list_price: null, url, image: null, ean, categories: [] }) as Offer;
const target = (over: Partial<CheckTarget> = {}): CheckTarget => ({
  ids: ['a'], store_id: 'd1', product_name: 'Cocada', url: 'https://www.d1.com.co/cocada-23/p', ean: null, city: 'bogota', ...over,
});

describe('reconocer el mismo producto', () => {
  it('ignora www, mayúsculas, parámetros y barra final', () => {
    expect(urlKey('https://www.d1.com.co/Cocada-23/p/?x=1')).toBe(urlKey('https://d1.com.co/cocada-23/p'));
  });
  it('encuentra por dirección', () => {
    const found = findOffer([offer('https://www.d1.com.co/otra/p', 1), offer(target().url, 900)], target());
    expect(found?.price).toBe(900);
  });
  it('no adivina un producto parecido', () => {
    expect(findOffer([offer('https://www.d1.com.co/cocada-50/p', 1500)], target())).toBeNull();
  });
  it('usa el código de barras solo si hay uno', () => {
    const t = target({ ean: '770' });
    expect(findOffer([offer('https://www.d1.com.co/nueva/p', 950, '770')], t)?.price).toBe(950);
    expect(findOffer([offer('https://x/1', 1, '770'), offer('https://x/2', 2, '770')], t)).toBeNull();
  });
  it('saca el identificador de una dirección VTEX', () => {
    expect(vtexLinkText(target().url)).toBe('cocada-23');
    expect(vtexLinkText('https://www.alkosto.com/producto/123')).toBeNull();
  });
});

describe('seguridad', () => {
  it.each(['https://atacante.test/cocada-23/p', 'http://127.0.0.1:8000/x/p', 'https://d1.com.co.atacante.test/x/p'])(
    'rechaza una dirección ajena sin consultar: %s', async (url) => {
      const spy = vi.spyOn(globalThis, 'fetch');
      await expect(lookupOffer(target({ url }))).rejects.toThrow(/no es de esa tienda/);
      expect(spy).not.toHaveBeenCalled();
      spy.mockRestore();
    });
});

describe('runChecks', () => {
  const sleep = vi.fn(async () => {});
  it('consulta una vez y guarda para todos los que la siguen', async () => {
    const lookup = vi.fn(async () => offer(target().url, 850));
    const out = await runChecks([target({ ids: ['a', 'b'] })], { lookup, sleep });
    expect(lookup).toHaveBeenCalledOnce();
    expect(out.results).toEqual([{ id: 'a', price: 850, list_price: null }, { id: 'b', price: 850, list_price: null }]);
  });
  it('si no lo encuentra, no anota ningún precio', async () => {
    const out = await runChecks([target()], { lookup: async () => null, sleep });
    expect(out.results).toEqual([]);
    expect(out.summary.not_found).toBe(1);
  });
  it('deja de insistir con una tienda que falla, sin frenar las demás', async () => {
    const lookup = vi.fn(async (t: CheckTarget) => {
      if (t.store_id === 'd1') throw new Error('HTTP 403');
      return offer(t.url, 10);
    });
    const list = [...Array.from({ length: 5 }, () => target()), target({ store_id: 'jumbo', ids: ['z'] })];
    const out = await runChecks(list, { lookup, sleep });
    expect(out.summary).toMatchObject({ errors: 3, skipped: 2, found: 1 });
    expect(lookup).toHaveBeenCalledTimes(4);
  });
  it('hace una pausa entre consultas', async () => {
    const pause = vi.fn(async () => {});
    await runChecks([target(), target(), target()], { lookup: async () => null, sleep: pause });
    expect(pause).toHaveBeenCalledTimes(2);
  });
});

describe('cambio de precio', () => {
  it('calcula bajadas y subidas', () => {
    expect(priceChange(1000, 900)).toEqual({ diff: -100, percent: -10 });
    expect(priceChange(900, 900)).toEqual({ diff: 0, percent: 0 });
  });
  it('toma la fecha más reciente', () => {
    expect(lastCheck({ created_at: 'a', price_history: [
      { price: 1, list_price: null, checked_at: '2026-12-03' }, { price: 1, list_price: null, checked_at: '2026-12-01' }] }))
      .toBe('2026-12-03');
  });
});
