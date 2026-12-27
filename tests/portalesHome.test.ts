import { describe, expect, it } from 'vitest';
import { alternar, coleccionesFalabella, comparar, elegir } from '../src/lib/portalesHome';
import { limpiarNombre, type Articulo } from '../src/lib/tiendasHome';
import { parseFalabella } from '../src/lib/providers/falabella';
import type { EnTienda } from '../src/lib/homePrecios';

const art = (ean: string, nombre: string, categoria = ''): Articulo => ({ ean, nombre, categoria, marca: null, imagen: 'i', precio: 1000, url: 'u' });
const en = (id: string, precio: number, ...eans: string[]): EnTienda => [id, id, new Map(eans.map((e) => [e, { precio, url: 'u' }]))];

describe('elegir', () => {
  it('deja por fuera combos, cobros y licores', () => {
    const l = [art('1', 'TV LG + Barra'), art('2', 'BOLSA PAPEL EXITO'), art('3', 'Cerveza Lata x6'), art('4', 'Soda', '/Vinos y licores/'), art('5', 'Arroz Diana')];
    expect(elegir(l).map((x) => x.nombre)).toEqual(['Arroz Diana']);
  });
  it('no deja que una sección ocupe todo ni repite códigos', () => {
    expect(elegir([art('1', 'TV A'), art('01', 'TV A'), art('2', 'TV B'), art('3', 'TV C')]).map((x) => x.ean)).toEqual(['1', '2']);
  });
});

it('compara con las demás tiendas, sin contar la misma ni su hermana', () => {
  const d = comparar('alkosto', art('0123', 'TV'), [en('alkosto', 1000, '123'), en('ktronix', 1000, '123'), en('jumbo', 900, '123')]);
  expect(d.otras?.map((o) => o.tienda)).toEqual(['jumbo']);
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
