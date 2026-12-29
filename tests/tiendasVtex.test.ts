import { afterEach, describe, expect, it, vi } from 'vitest';
import { atiende, searchStores, STORES } from '../src/lib/providers';
import { catalogVtex, parseVtex, vtexHeaders, type VtexStoreConfig } from '../src/lib/providers/vtex';
import { findCity } from '../src/lib/cities';
import { SELLOS } from '../src/lib/sellosTienda';
import { VTEX, vtexEn } from '../src/lib/tiendasHome';
import { TIENDAS } from '../src/lib/tiendas';

afterEach(() => vi.unstubAllGlobals());

describe('Tiendas VTEX regionales y nacionales', () => {
  it('omite /regions en tiendas VTEX de catálogo único (regional: false)', async () => {
    const fetchMock = vi.fn(async (url: string) => {
      if (url.includes('/api/checkout/pub/regions')) {
        throw new Error('no debe consultar regions cuando regional === false');
      }
      return new Response(
        JSON.stringify([
          {
            productName: 'Leche Colanta Pasteurizada 1000 ml',
            brand: 'Colanta',
            linkText: 'leche-colanta-pasteurizada-1000-ml',
            categories: ['/Lácteos/Leche/'],
            items: [
              {
                ean: '7702129001052',
                images: [{ imageUrl: 'https://mercacentro.vteximg.com.br/arquivos/ids/1/leche.jpg' }],
                sellers: [
                  {
                    sellerId: '1',
                    commertialOffer: { Price: 4500, ListPrice: 4900, IsAvailable: true, AvailableQuantity: 10 },
                  },
                ],
              },
            ],
          },
        ]),
        { status: 200 },
      );
    });
    vi.stubGlobal('fetch', fetchMock);

    const mercacentro = STORES.find((s) => s.id === 'mercacentro') as VtexStoreConfig;
    const headers = await vtexHeaders(mercacentro, findCity('ibague'));
    expect(headers).not.toBeNull();
    expect(headers?.Cookie).toBeUndefined();

    const offers = await catalogVtex(mercacentro, 'leche', findCity('ibague'), 4);
    expect(offers).toHaveLength(1);
    expect(offers[0]).toMatchObject({
      store_id: 'mercacentro',
      name: 'Leche Colanta Pasteurizada 1000 ml',
      price: 4500,
      list_price: 4900,
      ean: '7702129001052',
      url: 'https://www.mercacentro.com/leche-colanta-pasteurizada-1000-ml/p',
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('exige región cuando regional no es false (tiendas regionalizadas)', async () => {
    const fetchMock = vi.fn(async () => new Response('[{"id":"x","sellers":[]}]', { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);

    const euro = STORES.find((s) => s.id === 'euro') as VtexStoreConfig;
    const headers = await vtexHeaders(euro, findCity('bogota'));
    expect(headers).toBeNull();
  });

  it('parsea respuestas reales de VTEX para nuevas tiendas (Euro, La Rebaja, Haceb)', () => {
    const haceb = STORES.find((s) => s.id === 'haceb') as VtexStoreConfig;
    const offers = parseVtex(
      [
        {
          productName: 'Lavadora ZOÜ 20 Kilogramos Haceb Digital',
          brand: 'Haceb',
          linkText: 'lavadora-zou-20-kg-haceb',
          categories: ['/Electrodomésticos/Lavadoras/'],
          items: [
            {
              ean: '7704353460025',
              images: [{ imageUrl: 'https://hacebco.vteximg.com.br/arquivos/ids/10/lavadora.jpg' }],
              sellers: [
                {
                  sellerId: '1',
                  commertialOffer: { Price: 1799900, ListPrice: 2199900, IsAvailable: true, AvailableQuantity: 5 },
                },
              ],
            },
          ],
        },
      ],
      haceb,
      4,
    );
    expect(offers[0]).toMatchObject({
      store_id: 'haceb',
      store_name: 'Haceb',
      price: 1799900,
      savings: 400000,
      ean: '7704353460025',
    });
  });

  it('respeta la cobertura por ciudad de cada tienda regional', () => {
    const byId = (id: string) => STORES.find((s) => s.id === id)!;

    expect(atiende(byId('euro'), 'medellin')).toBe(true);
    expect(atiende(byId('euro'), 'bogota')).toBe(false);

    expect(atiende(byId('mercacentro'), 'ibague')).toBe(true);
    expect(atiende(byId('mercacentro'), 'bogota')).toBe(true);
    expect(atiende(byId('mercacentro'), 'cali')).toBe(false);

    expect(atiende(byId('mercaldas'), 'manizales')).toBe(true);
    expect(atiende(byId('mercaldas'), 'pereira')).toBe(true);
    expect(atiende(byId('mercaldas'), 'bogota')).toBe(false);

    expect(atiende(byId('colsubsidio'), 'bogota')).toBe(true);
    expect(atiende(byId('colsubsidio'), 'barranquilla')).toBe(true);
    expect(atiende(byId('colsubsidio'), 'medellin')).toBe(false);

    for (const id of ['larebaja', 'locatel', 'pepeganga', 'homesentry', 'panamericana', 'tugo', 'haceb']) {
      expect(atiende(byId(id), 'bogota')).toBe(true);
      expect(atiende(byId(id), 'cali')).toBe(true);
    }
  });

  it('mantiene el inicio con las 6 VTEX originales y expone las nuevas por ciudad en vtexEn', () => {
    expect(VTEX.map((s) => s.id).sort()).toEqual(['carulla', 'd1', 'easy', 'exito', 'jumbo', 'olimpica']);
    expect(vtexEn('medellin').map((s) => s.id)).toContain('euro');
    expect(vtexEn('medellin').map((s) => s.id)).not.toContain('mercaldas');
    expect(vtexEn('manizales').map((s) => s.id)).toContain('mercaldas');
    expect(vtexEn('bogota').map((s) => s.id)).toContain('larebaja');
    expect(vtexEn('bogota').map((s) => s.id)).toContain('haceb');
  });

  it('todas las tiendas registradas tienen sello propio y página en /tiendas, vendan o no en Bogotá', () => {
    for (const store of STORES) {
      expect(SELLOS[store.id], `falta sello para ${store.id}`).toBeDefined();
    }
    expect(TIENDAS.map((t) => t.id)).toEqual(STORES.map((s) => s.id));
  });

  it('el buscador le pasa a Cañaveral cuántos productos traer', async () => {
    const productos = Array.from({ length: 30 }, (_, i) => ({ name: `Leche ${i} 1 L`, slug: `leche-${i}`, price: 4000, stock: 5, isAvailable: true }));
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({ data: { searchProducts: { products: productos } } })));
    const [r] = await searchStores('leche', findCity('cali'), 16, (id) => id === 'canaveral');
    expect(r.offers).toHaveLength(16);
  });
});

describe('página de una tienda con pocos productos guardados', () => {
  it('usa su muestra diaria en vez de mostrar uno solo', async () => {
    vi.resetModules();
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    vi.stubEnv('SUPABASE_URL', 'https://db.test');
    vi.stubEnv('SUPABASE_ANON_KEY', 'publica');
    const guardada = { slug: 'olla-arrocera', title: 'Olla arrocera', refreshed_at: '2026-12-29T09:00:00Z', offers: [
      { store_id: 'tugo', store_name: 'Tugó', name: 'Olla arrocera', brand: null, price: 90000, list_price: null, url: 'https://www.tugo.co/olla/p', image: null, ean: null, categories: [] },
    ] };
    const mueble = (n: number) => ({ productName: `Silla ${n}`, brand: 'Tugó', linkText: `silla-${n}`, categories: ['/Sillas/'], items: [{ images: [], sellers: [{ sellerId: '1', commertialOffer: { Price: 100000 + n, ListPrice: 100000 + n, IsAvailable: true, AvailableQuantity: 3 } }] }] });
    vi.stubGlobal('fetch', vi.fn(async (url: string) => Response.json(String(url).includes('search_pages') ? [guardada] : Array.from({ length: 24 }, (_, i) => mueble(i)))));
    const { fichaDe, resumenDe, TIENDAS: tiendas } = await import('../src/lib/tiendas');
    expect(fichaDe('tugo').muestra?.length).toBeGreaterThan(0);
    const pedido = resumenDe(tiendas.find((t) => t.id === 'tugo')!);
    await vi.advanceTimersByTimeAsync(10_000);
    await pedido;
    const r = await resumenDe(tiendas.find((t) => t.id === 'tugo')!);
    expect(r!.resumen.productos).toBeGreaterThanOrEqual(20);
    vi.useRealTimers();
    vi.unstubAllEnvs();
  });
});
