import { afterEach, describe, expect, it, vi } from 'vitest';
import { findCity } from '../src/lib/cities';
import { ean13, ofertasVivas, paginaCatalogo } from '../src/lib/catalogoPlp';
import { consultaLimpia, getCollectionNode } from '../src/lib/collectionTaxonomy';
import { buildReport } from '../src/lib/ranking';
import { nombraProducto } from '../src/lib/normalize';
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
const arroz = { id: 'CATG1', query: 'arroz' };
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

  it('en vivo solo acepta lo que coincide y descarta garantías', () => {
    const vivas = ofertasVivas('lavadora', tienda(oferta('Lavadora LG 18kg'), oferta('Garantía extendida lavadora'), oferta('Instalación de lavadora'), oferta('Nevera Haceb')));
    expect(vivas.map((o) => o.nombre)).toEqual(['Lavadora LG 18kg']);
    expect(ofertasVivas('lácteos frescos', tienda(oferta('Nevera cajón frescos')))).toEqual([]);
  });

  it('quita la sección que el árbol antepone, menos cuando dice para quién es', () => {
    expect(consultaLimpia('Arroz', 'semillas arroz')).toBe('arroz');
    expect(consultaLimpia('Brasieres', 'mujer brasieres')).toBe('mujer brasieres');
    expect(consultaLimpia('Freidoras', 'freidora de aire air fryer')).toBe('freidora de aire air fryer');
    expect(getCollectionNode('alimentos-y-bebidas/despensa/arroz-legumbres-y-semillas/arroz')!.query).toBe('arroz');
    expect(getCollectionNode('electrohogar/linea-blanca/lavado/lavadoras')!.query).toBe('lavadoras');
    expect(getCollectionNode('tecnologia/telefonia/celulares-y-telefonos')!.query).toBe('celulares');
  });

  it('con una palabra, el título debe nombrar el producto al principio', () => {
    expect(nombraProducto('detergentes', 'Detergente Ariel 2kg')).toBe(true);
    expect(nombraProducto('neveras', 'Samsung Nevera 300L')).toBe(true);
    expect(nombraProducto('luces', 'Luz LED 9W')).toBe(true);
    expect(nombraProducto('arroz', 'CHUNKY Cordero, Arroz y Salmón 12 kilos')).toBe(false);
    expect(nombraProducto('celulares', 'Micrófono Para Celular')).toBe(false);
    expect(nombraProducto('perros', 'Alimento húmedo para Perros')).toBe(true);
    expect(nombraProducto('gatos', 'Alimento para gato Felix')).toBe(true);
    expect(nombraProducto('cunas', 'Cuna Corral Colecho')).toBe(true);
    expect(nombraProducto('cunas', 'Cuña para puerta')).toBe(false);
    expect(nombraProducto('pañales', 'Panal Huggies')).toBe(true);
    expect(nombraProducto('tapete para carro', 'Set de 4 tapetes para carro')).toBeNull();
  });

  it('la página de categoría aplica la misma regla a la búsqueda en vivo', () => {
    const report = buildReport('arroz', tienda(oferta('Arroz Diana 500g'), oferta('CHUNKY Cordero, Arroz y Salmón')), 'category');
    expect(report.offers.map((o: Offer) => o.name)).toEqual(['Arroz Diana 500g']);
  });

  it('un departamento que no nombra productos conserva lo que lo menciona', () => {
    const report = buildReport('tecnología', tienda(oferta('Reloj inteligente con tecnología NFC'), oferta('Escoba')), 'category');
    expect(report.offers.map((o: Offer) => o.name)).toEqual(['Reloj inteligente con tecnología NFC']);
    expect(ofertasVivas('tecnología', tienda(oferta('Reloj inteligente con tecnología NFC')))).toEqual([]);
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
