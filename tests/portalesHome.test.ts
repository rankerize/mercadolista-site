import { describe, expect, it } from 'vitest';
import { alternar, coleccionesFalabella, elegirAlkosto, limpiarNombre } from '../src/lib/portalesHome';
import { parseFalabella } from '../src/lib/providers/falabella';
import type { EnTienda } from '../src/lib/homePrecios';

const hit = (code_string: string, name_text_es: string, extra = {}) => ({
  code_string, name_text_es, lowestprice_double: 1000, url_es_string: '/x/p/1', 'img-310wx310h_string': 'https://i/x.webp', instockflag_boolean: true, ...extra,
});
const jumbo = (...eans: string[]): EnTienda[] => [['jumbo', 'Jumbo', new Map(eans.map((e) => [e, { precio: 900, url: 'u' }]))]];

describe('elegirAlkosto', () => {
  const A = '7704712454955';
  const B = '6937574810107';
  it('solo muestra ofertas que también vende otra tienda', () => {
    const r = elegirAlkosto({ hits: [hit(A, 'Nevera MABE'), hit(B, 'TV TCL')] }, jumbo(A));
    expect(r.map((d) => d.nombre)).toEqual(['Nevera MABE']);
    expect(r[0].otras?.[0]).toMatchObject({ nombre: 'Jumbo', precio: 900 });
  });
  it('deja por fuera combos y agotados', () => {
    const hits = [hit(A, 'TV LG + Barra de sonido'), hit(B, 'TV TCL', { instockflag_boolean: false })];
    expect(elegirAlkosto({ hits }, jumbo(A, B))).toEqual([]);
  });
  it('no deja que una sección ocupe todo', () => {
    const eans = ['7704712454951', '7704712454952', '7704712454953', '7704712454954'];
    expect(elegirAlkosto({ hits: eans.map((e, i) => hit(e, `TV ${i}`)) }, jumbo(...eans))).toHaveLength(3);
  });
});

it('limpia medidas y separadores del título', () => {
  expect(limpiarNombre('TV KALLEY 65" Pulgadas 164 cm 65G315')).toBe('TV KALLEY 65" 65G315');
  expect(limpiarNombre('Celular 18 Pro Max I 5G I 512 GB')).toBe('Celular 18 Pro Max, 5G, 512 GB');
  expect(limpiarNombre('Portátil Lenovo| Intel Core 5 | 16GB')).toBe('Portátil Lenovo, Intel Core 5, 16GB');
  expect(limpiarNombre('Barra HW-B400F')).toBe('Barra HW-B400F');
});

it('toma de la portada de Falabella las colecciones de producto, sin repetir', () => {
  const u = 'https://www.falabella.com.co/falabella-co/collection/';
  expect(coleccionesFalabella(`"${u}celulares?sid=1" "${u}banco-falabella?sid=2" "${u}celulares?sid=3" "${u}tenis"`)).toEqual(['celulares', 'tenis']);
});

it('alterna entre colecciones', () => {
  expect(alternar([['a', 'b'], [], ['c']], 5)).toEqual(['a', 'c', 'b']);
});

it('puede dejar por fuera a los vendedores externos de Falabella', () => {
  const p = (displayName: string, sellerId: string) => ({ displayName, sellerId, url: 'u', prices: [{ type: 'internetPrice', price: ['1.000'] }] });
  const html = `<script id="__NEXT_DATA__" type="application/json">${JSON.stringify({ props: { pageProps: { results: [p('ajeno', 'SC1'), p('propio', 'FALABELLA_COLOMBIA')] } } })}</script>`;
  const store = { id: 'falabella', name: 'Falabella', kind: 't', site: 'x' };
  expect(parseFalabella(html, store, 8, true).map((o) => o.name)).toEqual(['propio']);
  expect(parseFalabella(html, store, 8)).toHaveLength(2);
});
