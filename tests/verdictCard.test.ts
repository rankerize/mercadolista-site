import { describe, expect, it } from 'vitest';
import { verdictCard } from '../src/lib/verdictCard';

const verdict = { price: 4550, name: 'Arroz Diana 1000 g', headline: 'El mejor precio está en Olímpica', same_product: true };
const offer = (price: number, name = 'Arroz Florhuila x1kg') => ({ price, name, store_name: 'Jumbo' });

describe('verdictCard', () => {
  it('anuncia el menor precio solo si nada en la lista cuesta menos', () => {
    const card = verdictCard(verdict, [offer(4550), offer(5000)]);
    expect(card).toEqual({ tag: 'MENOR PRECIO HOY', title: verdict.headline, cheaper: null });
  });

  it('si hay algo más barato, nombra el producto comparado y señala el otro', () => {
    const card = verdictCard(verdict, [offer(4000, 'Arroz Carulla'), offer(3410), offer(4550)]);
    expect(card.tag).toBe('MEJOR PRODUCTO, MEJOR PRECIO');
    expect(card.title).toBe(verdict.name);
    expect(card.cheaper).toEqual(offer(3410));
  });

  it('no habla de «mismo producto» cuando el veredicto es de una sola tienda', () => {
    expect(verdictCard({ ...verdict, same_product: false }, [offer(3410)]).tag).toBe('OFERTA DESTACADA');
  });

  it('ignora precios en cero y funciona sin ofertas', () => {
    expect(verdictCard(verdict, [offer(0)]).cheaper).toBeNull();
    expect(verdictCard(verdict).tag).toBe('MENOR PRECIO HOY');
  });
});
