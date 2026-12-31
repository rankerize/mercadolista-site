import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { STORES } from '../src/lib/providers';
import type { ProductoTienda } from '../src/lib/tiendas';
import type { Offer } from '../src/lib/types';

const EAN = '7702001041510';
const oferta = (store_id: string, name: string, price: number, extra: Partial<Offer> = {}): Offer => ({
  store_id, store_name: STORES.find((s) => s.id === store_id)!.name, name, brand: 'Marca', price, list_price: null,
  url: `https://${store_id}.test/${name}`, image: null, ean: null, categories: [], ...extra,
});
const guardados = [
  { slug: 'leche', title: 'Leche', refreshed_at: '2026-12-29T09:00:00Z', offers: [
    oferta('makro', 'Leche entera 1 L', 4000, { ean: EAN }), oferta('jumbo', 'Leche entera 1 L', 5000, { ean: EAN }),
    oferta('makro', 'Leche deslactosada 1 L', 3000), oferta('makro', 'Leche light 1 L', 3500, { brand: 'Otra', list_price: 4000 }),
  ] },
  { slug: 'arroz', title: 'Arroz', refreshed_at: '2026-12-29T09:00:00Z', offers: [1, 2, 3].map((n) => oferta('makro', `Arroz ${n} kg`, n * 4000)) },
];
const catalogo = {
  copiados: 2, fecha: '2026-12-29T06:30:00Z', total: 1, marcas: [], categorias: [{ id: 'CATG1', cuenta: 1 }],
  productos: [{ nombre: 'Arroz 500 g', marca: 'Diana', ean: EAN, precio: 2000, precio_lista: null, tienda: 'Olímpica', tienda_id: 'olimpica', url: 'https://o', imagen: null,
    todas_tiendas: ['Olímpica', 'Jumbo'], todos_precios: [2000, 2500], todas_urls: ['https://o', 'https://j'] }],
};

let paginaTienda: typeof import('../src/lib/tiendaPlp')['paginaTienda'];
let filtrarTienda: typeof import('../src/lib/tiendaPlp')['filtrarTienda'];
let rpc: ReturnType<typeof vi.fn>;
beforeEach(async () => {
  vi.resetModules();
  ({ paginaTienda, filtrarTienda } = await import('../src/lib/tiendaPlp'));
  rpc = vi.fn(async () => Response.json(catalogo));
  vi.stubGlobal('fetch', vi.fn(async (url: string, init: RequestInit) => (String(url).includes('search_pages') ? Response.json(guardados) : rpc(url, init))));
  vi.stubEnv('CATALOGO_URL', '');
  vi.stubEnv('CATALOGO', 'activado');
  vi.stubEnv('SUPABASE_URL', 'https://db.test');
  vi.stubEnv('SUPABASE_ANON_KEY', 'publica');
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('productos de una tienda', () => {
  it('una tienda copiada sale del catálogo, con su precio y el de las otras', async () => {
    const p = (await paginaTienda('olimpica', { seccion: 'alimentos-y-bebidas/despensa', pagina: 2 }))!;
    const [url, init] = rpc.mock.calls[0];
    expect(url).toBe('https://db.test/rest/v1/rpc/catalogo_tienda');
    expect(JSON.parse(init.body)).toMatchObject({ p_tienda: 'olimpica', p_orden: 'ahorro', p_pagina: 2, p_categoria: expect.any(String) });
    expect(p.offers[0]).toMatchObject({ store_name: 'Olímpica', price: 2000, others: [{ store_name: 'Jumbo', price: 2500 }] });
    expect(p.camino.map((c) => c.seccion)).toEqual(['alimentos-y-bebidas', 'alimentos-y-bebidas/despensa']);
  });

  it('las demás salen de los precios guardados y se navegan por tema', async () => {
    const todo = (await paginaTienda('makro'))!;
    expect(rpc).not.toHaveBeenCalled();
    expect(todo.total).toBe(6);
    // Primero donde Makro es la más barata.
    expect(todo.offers[0]).toMatchObject({ name: 'Leche entera 1 L', others: [{ store_name: 'Jumbo', price: 5000 }] });
    expect(todo.categorias.map((c) => [c.seccion, c.cuenta])).toEqual([['arroz', 3], ['leche', 3]]);
    const leche = (await paginaTienda('makro', { seccion: 'leche', orden: 'price-asc' }))!;
    expect(leche.offers.map((o) => o.price)).toEqual([3000, 3500, 4000]);
    expect(await paginaTienda('makro', { seccion: 'no-existe' })).toBeNull();
  });

  it('sin la función instalada usa lo guardado y no apaga el resto del catálogo', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    rpc.mockImplementation(async (url: string) => (url.endsWith('catalogo_tienda') ? new Response('{}', { status: 404 }) : Response.json({ al_dia: [] })));
    expect((await paginaTienda('jumbo'))?.offers.map((o) => o.price)).toEqual([5000]);
    const { consultar } = await import('../src/lib/catalogoPlp');
    await expect(consultar({ p_categoria: 'x' })).resolves.toEqual({ al_dia: [] });
  });

  it('filtra, ordena y reparte en páginas de 20', () => {
    const p = (n: number, extra: Partial<ProductoTienda> = {}) => ({ name: `P${String(n).padStart(2, '0')}`, brand: 'Marca', price: n * 100_000, list_price: null, others: [], ahorro: 0, temas: [], ...extra }) as unknown as ProductoTienda;
    const lista = Array.from({ length: 45 }, (_, i) => p(i + 1));
    expect(filtrarTienda(lista, { pagina: 3 })).toMatchObject({ total: 45, offers: { length: 5 } });
    expect(filtrarTienda(lista, { rango: 'under-500k', orden: 'price-desc' }).offers.map((o) => o.price)).toEqual([5, 4, 3, 2, 1].map((n) => n * 100_000));
    expect(filtrarTienda([...lista, p(50, { brand: 'MARCA', list_price: 6_000_000 })], { descuento: true, marcas: ['marca'] }).total).toBe(1);
  });
});
