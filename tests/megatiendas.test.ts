import { afterEach, describe, expect, it, vi } from 'vitest';
import { searchStores, STORES } from '../src/lib/providers';
import { findCity } from '../src/lib/cities';
import { TIENDAS } from '../src/lib/tiendas';
import { VTEX, vtexEn } from '../src/lib/tiendasHome';

const ids = async (ciudad: string) => {
  vi.stubGlobal('fetch', vi.fn(async () => new Response('[]')));
  const resultados = await searchStores('arroz', findCity(ciudad), 4, (id) => id === 'megatiendas');
  return resultados.map((r) => r.store_id);
};

afterEach(() => vi.unstubAllGlobals());

describe('Megatiendas, solo en Cartagena', () => {
  it('se consulta en Cartagena y en ninguna otra ciudad', async () => {
    expect(await ids('cartagena')).toEqual(['megatiendas']);
    expect(await ids('bogota')).toEqual([]);
    expect(await ids('santa-marta')).toEqual([]);
  });

  it('entra en la página de producto solo en Cartagena', () => {
    expect(vtexEn('cartagena').map((s) => s.id)).toContain('megatiendas');
    expect(vtexEn('bogota').map((s) => s.id)).not.toContain('megatiendas');
  });

  it('no entra en el inicio ni en las páginas de tienda', () => {
    expect(STORES.map((s) => s.id)).toContain('megatiendas');
    expect(VTEX.map((s) => s.id)).not.toContain('megatiendas');
    expect(TIENDAS.map((t) => t.id)).not.toContain('megatiendas');
  });
});
