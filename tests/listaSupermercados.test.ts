import { describe, expect, it, vi } from 'vitest';

const consultadas: string[] = [];
vi.mock('../src/lib/providers', async (original) => {
  const real = await original<typeof import('../src/lib/providers')>();
  return {
    ...real,
    searchWithAlternates: vi.fn(async (_q: string, c: { id: string }, _l: unknown, include: (id: string) => boolean) => {
      consultadas.push(...real.STORES.filter((s) => real.atiende(s, c.id) && include(s.id)).map((s) => s.id));
      return [];
    }),
  };
});

import { makeItem, searchList } from '../src/lib/shopping';
import { DEFAULT_CITY, findCity } from '../src/lib/cities';
import { alternatesFor } from '../src/lib/categorySynonyms';

describe('lista de compras', () => {
  it('consulta únicamente supermercados disponibles en la ciudad', async () => {
    consultadas.length = 0;
    await searchList([makeItem('leche', 'TODAS', 'mililitros', 1000)], DEFAULT_CITY);
    expect([...new Set(consultadas)].sort()).toEqual([
      'carulla', 'd1', 'exito', 'jumbo', 'makro', 'mercacentro', 'mercamio', 'olimpica', 'pricesmart',
    ]);

    consultadas.length = 0;
    await searchList([makeItem('leche', 'TODAS', 'mililitros', 1000)], findCity('medellin'));
    expect([...new Set(consultadas)].sort()).toEqual([
      'carulla', 'd1', 'euro', 'exito', 'jumbo', 'lavaquita', 'makro', 'olimpica', 'pricesmart',
    ]);

    consultadas.length = 0;
    await searchList([makeItem('leche', 'TODAS', 'mililitros', 1000)], findCity('cali'));
    expect([...new Set(consultadas)].sort()).toEqual([
      'canaveral', 'carulla', 'd1', 'exito', 'jumbo', 'makro', 'mercamio', 'olimpica', 'pricesmart',
    ]);

    consultadas.length = 0;
    await searchList([makeItem('leche', 'TODAS', 'mililitros', 1000)], findCity('bucaramanga'));
    expect([...new Set(consultadas)].sort()).toEqual([
      'carulla', 'd1', 'elsuper', 'exito', 'jumbo', 'olimpica', 'pricesmart',
    ]);

    consultadas.length = 0;
    await searchList([makeItem('leche', 'TODAS', 'mililitros', 1000)], findCity('manizales'));
    expect([...new Set(consultadas)].sort()).toEqual([
      'carulla', 'd1', 'exito', 'jumbo', 'mercaldas', 'olimpica',
    ]);
  });

  it('busca «extravirgen» y «extra virgen»', () => {
    expect(alternatesFor('aceite oliva extravirgen')).toEqual(['aceite oliva extra virgen']);
    expect(alternatesFor('aceite oliva extra virgen 500 ml')).toEqual(['aceite oliva extravirgen 500 ml']);
  });
});
