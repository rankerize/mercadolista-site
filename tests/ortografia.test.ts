import { beforeEach, describe, expect, it, vi } from 'vitest';

const getResults = vi.hoisted(() => vi.fn());
vi.mock('../src/lib/searchCache', () => ({ getResults }));

import { buscarCorregido } from '../src/lib/busquedaCorregida';
import { corregir, distancia, sonido } from '../src/lib/ortografia';
import { SEEDS } from '../src/lib/searchSeeds';
import { getSuggestions } from '../src/lib/suggestions';

describe('corregir', () => {
  it.each([
    ['detergnte', 'detergente'],
    ['cocacola', 'coca cola'],
    ['shampo', 'shampoo'],
    ['serveza', 'cerveza'],
    ['cerbeza', 'cerveza'],
    ['nebera', 'nevera'],
    ['guevos', 'huevos'],
    ['samsum', 'samsung'],
    ['ipone 15', 'iphone 15'],
    ['pechuga de poyo', 'pechuga de pollo'],
    ['aguardinte antioqueno', 'aguardiente antioqueno'],
    ['lava platos', 'lavaplatos'],
    ['cat show', 'cat chow'],
  ])('%s → %s', (escrita, esperada) => expect(corregir(escrita)).toBe(esperada));

  it('no toca lo que está bien escrito', () => {
    for (const bien of ['leche', 'champú', 'pañales etapa 3', 'papel higiénico', 'televisor 55 pulgadas', 'arroz diana 500g',
      'iphone 15', 'acetaminofén', 'guantes de boxeo', 'peluquería', 'coca cola', 'dove', 'jumbo', 'atún']) {
      expect(corregir(bien), bien).toBeNull();
    }
    const cambiadas = SEEDS.map((seed) => seed.name).filter((nombre) => corregir(nombre));
    expect(cambiadas).toEqual([]);
  });

  it('no adivina en palabras cortas, códigos ni números', () => {
    for (const q of ['tv', 'xyz', 'abc1', '12345', 'un55du7000', 'dolx']) expect(corregir(q), q).toBeNull();
  });

  it('sonido y distancia', () => {
    expect(sonido('serveza')).toBe(sonido('cerveza'));
    expect(sonido('kolanta')).toBe(sonido('colanta'));
    expect(distancia('lehce', 'leche', 2)).toBe(1);
    expect(distancia('leche', 'televisor', 2)).toBeGreaterThan(2);
  });
});

describe('buscarCorregido', () => {
  const city = { id: 'bogota', name: 'Bogotá' } as any;
  const con = (n: number, tiendas = 2) => ({
    report: { relaxed: false, offers: Array.from({ length: n }, (_, i) => ({ store_id: `t${i % tiendas}` })) },
    updatedAt: null, title: '', variants: [], indexable: false,
  });
  const responde = (mapa: Record<string, any>) => getResults.mockImplementation(async (q: string) => {
    if (mapa[q] instanceof Error) throw mapa[q];
    return mapa[q];
  });
  beforeEach(() => { getResults.mockReset(); });

  it('usa lo corregido cuando lo escrito no encuentra nada', async () => {
    responde({ detergnte: con(0), detergente: con(40) });
    const result = await buscarCorregido('detergnte', city);
    expect(result.correccion).toEqual({ escrita: 'detergnte', usada: 'detergente' });
    expect(result.report.offers).toHaveLength(40);
  });

  it('«cocacola» encuentra una sola tienda: gana «coca cola»', async () => {
    responde({ cocacola: con(6, 1), 'coca cola': con(60, 8) });
    expect((await buscarCorregido('cocacola', city)).correccion?.usada).toBe('coca cola');
  });

  it('si suenan igual, gana la que encuentra muchas más', async () => {
    responde({ cocacola: con(8, 3), 'coca cola': con(120, 9) });
    expect((await buscarCorregido('cocacola', city)).correccion?.usada).toBe('coca cola');
    responde({ cocacola: con(60, 3), 'coca cola': con(120, 9) });
    expect((await buscarCorregido('cocacola', city)).correccion).toBeNull();
  });

  it('no espera de más a la búsqueda mal escrita', async () => {
    vi.useFakeTimers();
    getResults.mockImplementation((q: string) => (q === 'detergente' ? Promise.resolve(con(40)) : new Promise(() => {})));
    const espera = buscarCorregido('detergnte', city);
    await vi.advanceTimersByTimeAsync(1300);
    expect((await espera).correccion?.usada).toBe('detergente');
    vi.useRealTimers();
  });

  it('si lo escrito existe en las tiendas, se respeta', async () => {
    responde({ detergnte: con(5), detergente: con(40) });
    expect((await buscarCorregido('detergnte', city)).correccion).toBeNull();
  });

  it('si ninguna encuentra, se queda con lo escrito', async () => {
    responde({ detergnte: con(1, 1), detergente: con(0) });
    const result = await buscarCorregido('detergnte', city);
    expect(result.correccion).toBeNull();
    expect(result.report.offers).toHaveLength(1);
  });

  it('una falla no tumba la otra búsqueda', async () => {
    responde({ detergnte: new Error('timeout'), detergente: con(40) });
    expect((await buscarCorregido('detergnte', city)).correccion?.usada).toBe('detergente');
    responde({ detergnte: con(0), detergente: new Error('timeout') });
    expect((await buscarCorregido('detergnte', city)).correccion).toBeNull();
    responde({ detergnte: new Error('timeout'), detergente: new Error('timeout') });
    await expect(buscarCorregido('detergnte', city)).rejects.toThrow('timeout');
  });

  it('«tal cual», categorías y palabras correctas hacen una sola consulta', async () => {
    responde({ detergnte: con(0), leche: con(9) });
    await buscarCorregido('detergnte', city, { literal: true });
    await buscarCorregido('detergnte', city, { mode: 'category' });
    await buscarCorregido('leche', city);
    expect(getResults).toHaveBeenCalledTimes(3);
  });
});

describe('sugerencias', () => {
  it('propone lo corregido y deja buscar tal cual', () => {
    const lista = getSuggestions('detergnte');
    expect(lista[0]).toMatchObject({ type: 'buscar', url: '/search/?query=detergente' });
    expect(lista[0].sublabel).toContain('Quisiste decir');
    expect(lista.some((s) => s.type === 'categoria')).toBe(true);
    expect(lista.at(-1)!.url).toBe('/search/?query=detergnte&literal=1');
  });

  it('a medio escribir no corrige', () => {
    for (const q of ['deterg', 'cerv', 'samsu', 'coca']) expect(getSuggestions(q)[0].label, q).toBe(`Buscar "${q}"`);
  });
});
