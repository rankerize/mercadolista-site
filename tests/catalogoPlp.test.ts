import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { findCity } from '../src/lib/cities';
import { TIENDAS_COPIADAS, ean13, ofertasVivas } from '../src/lib/catalogoPlp';
import { consultaLimpia, getCollectionNode } from '../src/lib/collectionTaxonomy';
import { buildReport } from '../src/lib/ranking';
import { nombraProducto } from '../src/lib/normalize';
// @ts-expect-error: script de Node sin tipos
import { TIENDAS } from '../scripts/catalogo/tiendas.mjs';
import type { Offer, StoreOutcome } from '../src/lib/types';

vi.mock('../src/lib/providers', async (original) => ({ ...(await original<typeof import('../src/lib/providers')>()), searchWithAlternates: vi.fn(async () => []) }));

const oferta = (name: string, price = 1000, ean: string | null = null): Offer => ({
  store_id: 'alkosto', store_name: 'Alkosto', name, brand: null, price, list_price: null, url: `https://x/${name}`, image: null, ean, categories: [],
});
const tienda = (...offers: Offer[]): StoreOutcome[] => [{ store_id: 'alkosto', store_name: 'Alkosto', kind: 'tecnologia', offers }];
const producto = {
  nombre: 'Arroz Diana x500g', marca: 'Diana', ean: '7702511000014', tienda_id: 'jumbo', tienda: 'Jumbo', url: 'https://j', imagen: null, precio: 2000, precio_lista: null,
  tiendas: 2, todas_tiendas: ['Jumbo', 'Éxito'], todos_precios: [2000, 2500], todas_urls: ['https://j', 'https://e'],
};
const datos = { al_dia: ['carulla', 'exito', 'jumbo', 'olimpica'], copiados: 12, fecha: '2026-12-27T14:00:00Z', total: 1, tiendas: [], marcas: [], destacado: producto, productos: [producto] };
const arroz = { id: 'CATG1', query: 'arroz' };
const bogota = findCity('bogota');

// Módulo nuevo en cada prueba: guarda páginas y pausas en memoria.
let paginaCatalogo: typeof import('../src/lib/catalogoPlp')['paginaCatalogo'];
beforeEach(async () => {
  vi.resetModules();
  ({ paginaCatalogo } = await import('../src/lib/catalogoPlp'));
});

afterEach(() => {
  vi.useRealTimers();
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
    expect(Object.keys(TIENDAS)).toEqual(expect.arrayContaining([...TIENDAS_COPIADAS]));
    // Lo que se da por copiado es lo que el VPS copia cada noche.
    const guion = readFileSync('scripts/catalogo/vps/copiar.sh', 'utf8');
    expect(guion.match(/^TIENDAS=\((.*)\)$/m)![1].split(' ').sort()).toEqual([...TIENDAS_COPIADAS].sort());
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

  it('se enciende con CATALOGO=activado y usa la conexión de los precios guardados', async () => {
    const fetch = vi.fn(async (_url: string, _init: RequestInit) => Response.json(datos));
    vi.stubGlobal('fetch', fetch);
    vi.stubEnv('CATALOGO_URL', '');
    vi.stubEnv('SUPABASE_URL', 'https://db.test/');
    vi.stubEnv('SUPABASE_ANON_KEY', 'publica');
    for (const apagado of ['', 'no', 'apagado', '0', 'desactivado']) {
      vi.stubEnv('CATALOGO', apagado);
      expect(await paginaCatalogo(arroz, bogota)).toBeNull();
    }
    expect(fetch).not.toHaveBeenCalled();

    vi.stubEnv('CATALOGO', ' Activado ');
    expect((await paginaCatalogo(arroz, bogota))?.total).toBe(1);
    const [url, init] = fetch.mock.calls[0];
    expect(url).toBe('https://db.test/rest/v1/rpc/catalogo_plp');
    expect(init.headers).toMatchObject({ apikey: 'publica', Authorization: 'Bearer publica' });

    vi.stubEnv('SUPABASE_ANON_KEY', '');
    expect(await paginaCatalogo(arroz, bogota)).toBeNull();
  });

  it('si el catálogo falla o no tiene la categoría, devuelve null para buscar en vivo', async () => {
    vi.stubEnv('CATALOGO_URL', 'http://catalogo');
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.useFakeTimers();
    const respuestas = [
      async () => { throw new Error('caído'); },
      async () => new Response('{}', { status: 500 }),
      async () => Response.json({ ...datos, copiados: 0 }),
      async () => Response.json({ ...datos, copiados: 11 }),
    ];
    for (const respuesta of respuestas) {
      const fetch = vi.fn(respuesta);
      vi.stubGlobal('fetch', fetch);
      expect(await paginaCatalogo(arroz, bogota)).toBeNull();
      expect(fetch).toHaveBeenCalledTimes(1);
      vi.advanceTimersByTime(11 * 60_000); // pasa la pausa y lo guardado en memoria
    }
  });

  it('en las páginas siguientes no consulta las tiendas en vivo, solo usa lo que ya tenía', async () => {
    vi.stubEnv('CATALOGO_URL', 'http://catalogo');
    const fetch = vi.fn(async (_url: string, _init?: RequestInit) => Response.json(datos));
    vi.stubGlobal('fetch', fetch);
    const pagina = await paginaCatalogo(arroz, bogota, { pagina: 2 }, 0);
    expect(pagina).toMatchObject({ vivoListo: false });
    expect(fetch.mock.calls.map(([url]) => url)).toEqual(['http://catalogo/rest/v1/rpc/catalogo_plp']);
    expect(JSON.parse(String(fetch.mock.calls[0][1]!.body))).toMatchObject({ p_pagina: 2, p_vivo: [] });
  });

  it('tras un fallo deja descansar la base, pero sigue sirviendo lo que ya tenía', async () => {
    vi.useFakeTimers();
    vi.stubEnv('CATALOGO_URL', 'http://catalogo');
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.stubGlobal('fetch', vi.fn(async () => Response.json(datos)));
    expect(await paginaCatalogo(arroz, bogota)).not.toBeNull();
    const fetch = vi.fn(async () => { throw new Error('caído'); });
    vi.stubGlobal('fetch', fetch);
    for (const pagina of [2, 3, 4]) expect(await paginaCatalogo(arroz, bogota, { pagina })).toBeNull();
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(await paginaCatalogo(arroz, bogota)).not.toBeNull();
  });

  it('diez visitas a la vez hacen una sola consulta, y se renueva a los diez minutos', async () => {
    vi.useFakeTimers();
    vi.stubEnv('CATALOGO_URL', 'http://catalogo');
    const fetch = vi.fn(async () => Response.json(datos));
    vi.stubGlobal('fetch', fetch);
    const visitas = await Promise.all(Array.from({ length: 10 }, () => paginaCatalogo(arroz, bogota)));
    expect(visitas.every((v) => v?.total === 1)).toBe(true);
    expect(fetch).toHaveBeenCalledTimes(1);
    await paginaCatalogo(arroz, bogota, { marcas: ['Diana'] });
    expect(fetch).toHaveBeenCalledTimes(2);
    vi.advanceTimersByTime(11 * 60_000);
    await paginaCatalogo(arroz, bogota);
    expect(fetch).toHaveBeenCalledTimes(3);
  });

  it('las consultas distintas pasan de a dos y ninguna se pierde', async () => {
    vi.stubEnv('CATALOGO_URL', 'http://catalogo');
    let abiertas = 0;
    let maximo = 0;
    const fetch = vi.fn(async () => {
      maximo = Math.max(maximo, ++abiertas);
      await new Promise((resolve) => setTimeout(resolve, 5));
      abiertas--;
      return Response.json(datos);
    });
    vi.stubGlobal('fetch', fetch);
    const visitas = await Promise.all(Array.from({ length: 10 }, (_, i) => paginaCatalogo(arroz, bogota, { pagina: i + 1 })));
    expect(visitas.every((v) => v?.total === 1)).toBe(true);
    expect(fetch).toHaveBeenCalledTimes(10);
    expect(maximo).toBe(2);
  });

  it('si la copia de una tienda se queda atrás, la busca en vivo', async () => {
    vi.stubEnv('CATALOGO_URL', 'http://catalogo');
    const fetch = vi.fn(async (_url: string, _init: RequestInit) => Response.json({ ...datos, al_dia: ['carulla', 'exito', 'olimpica'] }));
    vi.stubGlobal('fetch', fetch);
    const { searchWithAlternates: buscar } = await import('../src/lib/providers');
    vi.mocked(buscar).mockClear();
    vi.mocked(buscar).mockImplementation(async (_q, _c, _n, filtro) => (filtro!('jumbo') ? [{ store_id: 'jumbo', store_name: 'Jumbo', kind: 'supermercado', offers: [{ ...oferta('Arroz Roa 500g'), store_id: 'jumbo' }] }] : []));
    expect(await paginaCatalogo(arroz, bogota)).not.toBeNull();
    expect(buscar).toHaveBeenCalledTimes(2);
    const enviado = fetch.mock.calls.map((c) => JSON.parse(c[1].body as string).p_vivo.map((v: any) => v.tienda_id));
    expect(enviado).toEqual([[], ['jumbo']]);
    // Ya sabe que falta Jumbo: la siguiente categoría lo busca desde el principio.
    await paginaCatalogo({ id: 'CATG2', query: 'arroz' }, bogota);
    expect(buscar).toHaveBeenCalledTimes(3);
    expect(fetch).toHaveBeenCalledTimes(3);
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
