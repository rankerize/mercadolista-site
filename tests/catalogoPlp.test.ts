import { afterEach, describe, expect, it, vi } from 'vitest';
import { findCity } from '../src/lib/cities';
import { TIENDAS_COPIADAS, consultaViva, ean13, ofertasVivas, paginaCatalogo } from '../src/lib/catalogoPlp';
// @ts-expect-error: script de Node sin tipos
import { TIENDAS } from '../scripts/catalogo/tiendas.mjs';
import type { Offer, StoreOutcome } from '../src/lib/types';

vi.mock('../src/lib/providers', () => ({ searchWithAlternates: vi.fn(async () => []) }));

const oferta = (name: string, price = 1000, ean: string | null = null): Offer => ({
  store_id: 'alkosto', store_name: 'Alkosto', name, brand: null, price, list_price: null, url: `https://x/${name}`, image: null, ean, categories: [],
});
const tienda = (...offers: Offer[]): StoreOutcome[] => [{ store_id: 'alkosto', store_name: 'Alkosto', kind: 'tecnologia', offers }];
const producto = {
  nombre: 'Arroz Diana x500g', marca: 'Diana', ean: '7702511000014', tienda_id: 'jumbo', tienda: 'Jumbo', url: 'https://j', imagen: null, precio: 2000, precio_lista: null,
  tiendas: 2, todas_tiendas: ['Jumbo', 'Éxito'], todos_precios: [2000, 2500], todas_urls: ['https://j', 'https://e'],
};
const datos = { copiados: 1, fecha: '2026-12-27T14:00:00Z', total: 1, tiendas: [], marcas: [], destacado: producto, productos: [producto] };
const categoria = (name: string, query = name.toLowerCase()) => ({ id: 'CATG1', name, query });
const arroz = categoria('Arroz', 'semillas arroz');
const bogota = findCity('bogota');

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('Página de categoría desde el catálogo', () => {
  it('lleva los códigos a la forma de la base', () => {
    expect(ean13('036000291452')).toBe('0036000291452');
    expect(ean13('7702511000014')).toBe('7702511000014');
    expect(ean13('07702511000014')).toBe('7702511000014');
    expect(ean13('ABC')).toBeNull();
    expect(ean13(null)).toBeNull();
  });

  it('toda tienda que se deja de buscar en vivo tiene quien la copie', () => {
    expect([...TIENDAS_COPIADAS].sort()).toEqual(Object.keys(TIENDAS).sort());
  });

  it('en vivo solo acepta lo que coincide y descarta garantías', () => {
    const vivas = ofertasVivas(categoria('Lavadora'), tienda(oferta('Lavadora LG 18kg'), oferta('Garantía extendida lavadora'), oferta('Instalación de lavadora'), oferta('Nevera Haceb')));
    expect(vivas.map((o) => o.nombre)).toEqual(['Lavadora LG 18kg']);
    expect(ofertasVivas(categoria('Lácteos frescos'), tienda(oferta('Nevera cajón frescos')))).toEqual([]);
  });

  it('quita la sección que el árbol antepone, menos cuando dice para quién es', () => {
    expect(consultaViva(arroz)).toEqual({ query: 'arroz', recortada: true });
    expect(consultaViva(categoria('Brasieres', 'mujer brasieres'))).toEqual({ query: 'mujer brasieres', recortada: false });
    expect(consultaViva(categoria('Celulares y Teléfonos', 'celulares')).query).toBe('celulares');
    const vivas = ofertasVivas(categoria('Sal', 'condimentos sal'), tienda(oferta('Sal Refisal 1kg'), oferta('Lámpara decorativa piedra de sal')));
    expect(vivas.map((o) => o.nombre)).toEqual(['Sal Refisal 1kg']);
    expect(ofertasVivas(arroz, tienda(oferta('CHUNKY Cordero, Arroz y Salmón 12 kilos')))).toEqual([]);
  });

  it('no confunde un accesorio con el producto', () => {
    const titulos = (name: string, ...nombres: string[]) => ofertasVivas(categoria(name), tienda(...nombres.map((n) => oferta(n)))).map((o) => o.nombre);
    expect(titulos('Celulares', 'Micrófono K8 Para Celular', 'Celular Infinix Smart 20')).toEqual(['Celular Infinix Smart 20']);
    expect(titulos('Perros', 'Alimento para Perros Ringo')).toEqual(['Alimento para Perros Ringo']);
    expect(ofertasVivas(categoria('Perros', 'mascotas perros'), tienda(oferta('Alimento Húmedo Perros Pedigree')))).toHaveLength(1);
  });

  it('no usa el catálogo sin configurar ni en ciudades sin precios copiados', async () => {
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    vi.stubEnv('CATALOGO_URL', '');
    expect(await paginaCatalogo(arroz, bogota)).toBeNull();
    vi.stubEnv('CATALOGO_URL', 'http://catalogo');
    expect(await paginaCatalogo(arroz, findCity('cali'))).toBeNull();
    expect(fetch).not.toHaveBeenCalled();
  });

  it('si el catálogo falla o no tiene la categoría, devuelve null para buscar en vivo', async () => {
    vi.stubEnv('CATALOGO_URL', 'http://catalogo');
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('caído'); }));
    expect(await paginaCatalogo(arroz, bogota)).toBeNull();
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{}', { status: 500 })));
    expect(await paginaCatalogo(arroz, bogota)).toBeNull();
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({ ...datos, copiados: 0 })));
    expect(await paginaCatalogo(arroz, bogota)).toBeNull();
  });

  it('arma la tarjeta con la tienda más barata y el precio de las otras', async () => {
    vi.stubEnv('CATALOGO_URL', 'http://catalogo/');
    const fetch = vi.fn(async (_url: string, _init: RequestInit) => Response.json(datos));
    vi.stubGlobal('fetch', fetch);
    const pagina = await paginaCatalogo(arroz, bogota, { rango: 'under-500k', marcas: ['Diana'], pagina: 2 });
    expect(pagina!.offers[0]).toMatchObject({ store_name: 'Jumbo', price: 2000, others: [{ store_name: 'Éxito', price: 2500, url: 'https://e' }] });
    expect(pagina!.verdict!.detail).toContain('Éxito');
    expect(fetch.mock.calls[0][0]).toBe('http://catalogo/rest/v1/rpc/catalogo_plp');
    expect(JSON.parse(fetch.mock.calls[0][1].body as string)).toMatchObject({ p_categoria: 'CATG1', p_max: 500000, p_marcas: ['Diana'], p_pagina: 2 });
  });
});
