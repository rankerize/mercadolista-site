import { describe, expect, it } from 'vitest';
import { leerPagina, numeros, pagerHtml, rutaPagina, tituloPagina } from '../src/lib/paginacion';
import { verdictCard } from '../src/lib/verdictCard';

it.each([[null, 1], ['', 1], ['0', 1], ['-3', 1], ['abc', 1], ['2.5', 1], ['99999', 1], ['1', 1], ['7', 7]])('lee ?pagina=%s como %i', (v, n) => {
  expect(leerPagina(v as string | null)).toBe(n);
});

it('la primera página no lleva número', () => {
  expect(rutaPagina('/categoria/moda', 1)).toBe('/categoria/moda');
  expect(rutaPagina('/categoria/moda', 3)).toBe('/categoria/moda?pagina=3');
});

it('pone, cambia y quita el número del título', () => {
  const base = 'Precios de Arroz en Colombia hoy · Mercado Lista';
  const dos = tituloPagina(base, 2);
  expect(dos).toBe('Precios de Arroz en Colombia hoy · Página 2 · Mercado Lista');
  expect(tituloPagina(dos, 3)).toContain('· Página 3 ·');
  expect(tituloPagina(dos, 1)).toBe(base);
});

it('elige qué números mostrar', () => {
  expect(numeros(1, 1)).toEqual([1]);
  expect(numeros(1, 5)).toEqual([1, 2, 3, 4, 5]);
  expect(numeros(10, 40)).toEqual([1, null, 8, 9, 10, 11, 12, null, 40]);
  expect(numeros(40, 40)).toEqual([1, null, 38, 39, 40]);
});

describe('enlaces', () => {
  it('con ruta son enlaces normales; pasada la 50 no se le ofrecen a Google', () => {
    const html = pagerHtml({ pagina: 50, paginas: 60, total: 1200, ruta: '/categoria/moda' });
    expect(html).toContain('href="/categoria/moda"');
    expect(html).toMatch(/href="\/categoria\/moda\?pagina=49" data-pagina="49" aria-label="Página anterior">/);
    expect(html).toMatch(/pagina=51"[^>]*rel="nofollow"/);
    expect(html).toContain('aria-current="page">50<');
  });
  it('sin ruta son botones, y con una sola página no sale nada', () => {
    const html = pagerHtml({ pagina: 1, paginas: 3, total: 50 });
    expect(html).not.toContain('<a ');
    expect(html).toContain('data-pagina="2"');
    expect(pagerHtml({ pagina: 1, paginas: 1, total: 5, ruta: '/x' })).toBe('');
  });
});

it('en la página 2 el recuadro no se anuncia como el menor precio', () => {
  const v = { price: 100, name: 'Arroz', same_product: true };
  const lista = [{ price: 150, name: 'Otro', store_name: 'Jumbo' }];
  expect(verdictCard(v, lista).tag).toBe('MENOR PRECIO HOY');
  expect(verdictCard(v, lista, true)).toEqual({ tag: 'MISMO PRODUCTO, MEJOR PRECIO', title: 'Arroz', cheaper: null });
});
