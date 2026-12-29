import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const searchStores = vi.fn();
vi.mock('../src/lib/providers', async (original) => ({ ...(await original<typeof import('../src/lib/providers')>()), searchStores: (...args: unknown[]) => searchStores(...args) }));

import { clearMemory, findCached, getResults, logSearch } from '../src/lib/searchCache';
import { buildRow, deriveVariants, spreadByStore, mergeOutcomes } from '../src/lib/searchSnapshot';
import { SEEDS } from '../src/lib/searchSeeds';
import { findCity } from '../src/lib/cities';
import { buildTargets } from '../scripts/busquedas/actualizar';
import type { Offer, StoreOutcome } from '../src/lib/types';

const leche = SEEDS.find((s) => s.name === 'Leche')!;
const STORES = ['exito', 'carulla', 'jumbo', 'olimpica', 'd1', 'alkosto'];

function offer(store: string, name: string, price: number): Offer {
  return {
    store_id: store, store_name: store, name, brand: null, price, list_price: null,
    url: `https://${store}.test/${encodeURIComponent(name)}`, image: null, ean: null, categories: [],
  };
}

const OFFERS = [
  offer('exito', 'Leche entera (1000 ml)', 4600),
  offer('jumbo', 'Leche Alqueria 1000ml', 4800),
  offer('d1', 'Leche Latti 1000 Ml', 4100),
  offer('exito', 'Leche entera x6und (6000 ml)', 27000),
  offer('jumbo', 'Leche Alqueria 6Und 1000ml', 28000),
  offer('olimpica', 'Leche Colanta 900 Ml X6 Unds', 21000),
  offer('olimpica', 'Leche Colanta 900 Ml', 3500),
  offer('d1', 'Leche Latti X900 Ml', 3200),
  offer('carulla', 'Leche Colanta entera (900 ml)', 3700),
];

const STATUS = STORES.map((id) => ({ id, name: id, kind: 'supermercado', count: 1, error: null }));

function row(overrides: Record<string, unknown> = {}) {
  return {
    slug: 'leche', city: 'bogota', title: 'Leche', query: 'leche', origin: 'catalogo',
    offers: OFFERS, stores: STATUS, variants: deriveVariants(leche, OFFERS), indexable: true,
    refreshed_at: new Date().toISOString(), ...overrides,
  };
}

function outcomes(offers: Offer[], failing: string[] = []): StoreOutcome[] {
  return STORES.map((id) => ({
    store_id: id, store_name: id, kind: 'supermercado',
    offers: offers.filter((o) => o.store_id === id), error: failing.includes(id) ? 'caída' : null,
  }));
}

let database: Record<string, unknown> = {};
const fetchMock = vi.fn(async (input: string, _init?: RequestInit) => {
  const url = new URL(input);
  if (url.pathname.endsWith('/rpc/log_search')) return new Response(null, { status: 204 });
  const id = `${url.searchParams.get('city')!.slice(3)}:${url.searchParams.get('slug')!.slice(3)}`;
  return new Response(JSON.stringify(database[id] ? [database[id]] : []), { status: 200 });
});

beforeEach(() => {
  process.env.SUPABASE_URL = 'https://db.test';
  process.env.SUPABASE_ANON_KEY = 'publica';
  vi.stubGlobal('fetch', fetchMock);
  database = { 'bogota:leche': row() };
  searchStores.mockReset();
  fetchMock.mockClear();
  clearMemory();
});
afterEach(() => vi.unstubAllGlobals());

const bogota = findCity('bogota');

describe('lectura de lo guardado', () => {
  it('responde sin consultar las tiendas', async () => {
    const result = await getResults('leche', bogota);
    expect(result.updatedAt).not.toBeNull();
    expect(result.report.offers).toHaveLength(OFFERS.length);
    expect(searchStores).not.toHaveBeenCalled();
  });

  it('arma «1 litro» y «six pack» a partir de «leche»', async () => {
    const litro = await getResults('leche de 1 litro', bogota);
    expect(litro.report.offers.map((o: any) => o.price)).toEqual([4100, 4600, 4800]);
    expect(litro.title).toBe('Leche 1 litro');
    expect(litro.report.query).toBe('leche de 1 litro');

    const paca = await getResults('leche paca de 6', bogota);
    expect(paca.report.offers.map((o: any) => o.price)).toEqual([21000, 27000, 28000]);
    expect(searchStores).not.toHaveBeenCalled();
  });

  it('filtra por marca y paquete cuando no hay guardado propio', async () => {
    database['bogota:leche'] = row({
      offers: [...OFFERS, offer('exito', 'Leche Colanta x6und 900ml', 22000)],
    });
    const result = await findCached('leche colanta six pack', 'bogota');
    expect(result!.report.offers.map((o: any) => o.price)).toEqual([21000, 22000]);
  });

  it('nunca usa precios de otra ciudad', async () => {
    searchStores.mockResolvedValue(outcomes([offer('exito', 'Leche Medellín 1000 ml', 9999)]));
    const result = await getResults('leche', findCity('medellin'));
    expect(result.updatedAt).toBeNull();
    expect(result.report.offers[0].price).toBe(9999);
  });

  it('con un guardado viejo consulta en vivo', async () => {
    database['bogota:leche'] = row({ refreshed_at: new Date(Date.now() - 48 * 3_600_000).toISOString() });
    searchStores.mockResolvedValue(outcomes([offer('exito', 'Leche nueva 1000 ml', 5000)]));
    const result = await getResults('leche', bogota);
    expect(result.updatedAt).toBeNull();
    expect(result.report.offers).toHaveLength(1);
  });

  it('si las tiendas fallan, muestra lo guardado aunque sea viejo', async () => {
    database['bogota:leche'] = row({ refreshed_at: new Date(Date.now() - 48 * 3_600_000).toISOString() });
    searchStores.mockRejectedValue(new Error('sin red'));
    const result = await getResults('leche', bogota);
    expect(result.updatedAt).not.toBeNull();
    expect(result.report.offers.length).toBeGreaterThan(0);
  });

  it('«Actualizar precios» ignora lo guardado', async () => {
    searchStores.mockResolvedValue(outcomes([offer('exito', 'Leche 1000 ml', 1234)]));
    const result = await getResults('leche', bogota, { live: true });
    expect(result.report.offers[0].price).toBe(1234);
  });

  it('en vivo pide el producto y filtra la paca aquí', async () => {
    database = {};
    searchStores.mockResolvedValue(outcomes(OFFERS));
    const result = await getResults('leche paca de 6', bogota);
    expect(searchStores).toHaveBeenCalledWith('leche', bogota, undefined, expect.any(Function));
    expect(result.report.offers.map((o: any) => o.price)).toEqual([21000, 27000, 28000]);
  });

  it('la categoría y la búsqueda libre leen la misma fila con reglas distintas', async () => {
    const mixed = [
      offer('exito', 'Celular Samsung A16', 700000), offer('jumbo', 'Celular Nokia 105', 90000),
      offer('d1', 'Micrófono para celular', 30000),
    ];
    database['bogota:celulares'] = row({ slug: 'celulares', title: 'Celulares', query: 'celulares', offers: mixed });
    const page = await getResults('celulares', bogota, { mode: 'category' });
    expect(page.report.offers.map((o: any) => o.price)).toEqual([90000, 700000]);
    const free = await getResults('celulares', bogota);
    expect(free.report.offers).toHaveLength(3);
    expect(searchStores).not.toHaveBeenCalled();
  });

  it('si lo guardado no cumple la regla de la categoría, consulta en vivo', async () => {
    database['bogota:cunas'] = row({ slug: 'cunas', query: 'cunas', offers: [offer('d1', 'Tapete de baño', 5000)] });
    searchStores.mockResolvedValue(outcomes([offer('exito', 'Cuna corral', 400000)]));
    const result = await getResults('cunas', bogota, { mode: 'category' });
    expect(result.report.offers.map((o: any) => o.name)).toEqual(['Cuna corral']);
  });

  it('en vivo suma los sinónimos de la categoría', async () => {
    searchStores.mockResolvedValue(outcomes(OFFERS));
    await getResults('cámaras profesionales', bogota, { mode: 'category' });
    expect(searchStores.mock.calls.map(([q]) => q)).toEqual(['cámaras profesionales', 'camara reflex', 'camara sin espejo']);
  });

  it('sin configurar Supabase funciona como antes', async () => {
    delete process.env.SUPABASE_URL;
    delete process.env.SUPABASE_ANON_KEY;
    searchStores.mockResolvedValue(outcomes(OFFERS));
    const result = await getResults('leche', bogota);
    expect(result.updatedAt).toBeNull();
    logSearch('leche', 'bogota', 3, 'busqueda', 'Mozilla');
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('registro de búsquedas', () => {
  const logged = () => fetchMock.mock.calls.filter(([url]) => String(url).includes('log_search'));

  it('anota el producto base, sin la presentación', () => {
    logSearch('Leche Six Pack', 'cali', 12, 'busqueda', 'Mozilla/5.0');
    expect(JSON.parse(logged()[0][1]!.body as string)).toEqual({
      p_slug: 'leche', p_query: 'leche', p_city: 'cali', p_results: 12, p_kind: 'busqueda',
    });
  });

  it('ignora robots y datos personales', () => {
    logSearch('leche', 'bogota', 1, 'busqueda', 'Googlebot/2.1');
    logSearch('juan@correo.com', 'bogota', 1, 'busqueda', 'Mozilla/5.0');
    expect(logged()).toHaveLength(0);
  });
});

describe('lo que se guarda', () => {
  const target = {
    slug: 'leche', city: 'bogota', title: 'Leche', queries: ['leche'], origin: 'catalogo' as const, seed: leche,
  };

  it('deja solo el producto: ni galletas ni extractores', () => {
    const noise = [offer('exito', 'Galletas de leche', 900), offer('jumbo', 'Extractor de leche', 90000)];
    const saved = buildRow(target, outcomes([...OFFERS, ...noise]))!;
    expect(saved.offers.map((o) => o.name).join()).not.toMatch(/Galletas|Extractor/);
    expect(saved.indexable).toBe(true);
  });

  it('una categoría guarda también lo que solo ella acepta', () => {
    const query = 'zapatos tenis hombre running';
    const offers = [offer('exito', 'Zapatos tenis urbanos', 90000), offer('jumbo', 'Zapatos tenis hombre running', 120000)];
    const base = { slug: 'x', city: 'bogota', title: 'x', queries: [query], origin: 'categoria' as const, seed: null };
    expect(buildRow(base, outcomes(offers))!.offers).toHaveLength(1);
    expect(buildRow({ ...base, category: query }, outcomes(offers))!.offers).toHaveLength(2);
  });

  it('no reemplaza un guardado si casi todas las tiendas fallaron', () => {
    expect(buildRow(target, outcomes(OFFERS, ['exito', 'jumbo']))).toBeNull();
  });

  it('una búsqueda de la gente solo se publica cuando se repite', () => {
    const user = { ...target, origin: 'busqueda' as const, seed: null };
    expect(buildRow(user, outcomes(OFFERS))!.indexable).toBe(false);
    expect(buildRow({ ...user, promoted: true }, outcomes(OFFERS))!.indexable).toBe(true);
  });

  it('crea presentaciones solo con ofertas suficientes', () => {
    const variants = deriveVariants(leche, OFFERS).map((v) => v.slug);
    expect(variants).toEqual(expect.arrayContaining(['leche-1-litro', 'leche-900-ml', 'leche-x6']));
    expect(variants).not.toContain('leche-900-ml-x6');
  });

  it('el recorte no deja fuera a las tiendas caras', () => {
    const many = [...Array(20)].map((_, i) => offer('d1', `Leche barata ${i}`, 100 + i));
    const picked = spreadByStore([...many, offer('jumbo', 'Leche cara', 99999)], 5);
    expect(picked.map((o) => o.store_id)).toContain('jumbo');
    expect(picked).toHaveLength(5);
  });

  it('junta varias consultas sin repetir ofertas', () => {
    const merged = mergeOutcomes([outcomes(OFFERS, ['d1']), outcomes(OFFERS)]);
    expect(merged.flatMap((o) => o.offers)).toHaveLength(OFFERS.length);
    expect(merged.find((o) => o.store_id === 'd1')!.error).toBeNull();
  });
});

describe('plan de la madrugada', () => {
  it('pone primero lo conocido, luego lo buscado y las categorías, sin repetir', () => {
    const targets = buildTargets([
      { slug: 'leche', query: 'leche', city: 'medellin', kind: 'busqueda', promoted: false },
      { slug: 'leche-colanta', query: 'leche colanta', city: 'bogota', kind: 'busqueda', promoted: true },
    ]);
    const ids = targets.map((t) => `${t.city}:${t.slug}`);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toContain('medellin:leche');
    expect(targets.find((t) => t.slug === 'leche-colanta')!.promoted).toBe(true);
    expect(targets.length).toBeLessThanOrEqual(600);
    expect(targets.some((t) => t.origin === 'categoria')).toBe(true);
  });

  it('lo que también es categoría se consulta con sus sinónimos', () => {
    const [target] = buildTargets([
      { slug: 'camaras-profesionales', query: 'camaras profesionales', city: 'cali', kind: 'busqueda', promoted: false },
    ]).filter((t) => t.slug === 'camaras-profesionales');
    expect(target.category).toBeTruthy();
    expect(target.queries).toContain('camara reflex');
  });
});
