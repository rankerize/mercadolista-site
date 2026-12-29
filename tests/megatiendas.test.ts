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

describe('Megatiendas, en la Costa (Cartagena, Barranquilla y Santa Marta)', () => {
  it('se consulta en Cartagena, Barranquilla y Santa Marta y no en otras ciudades', async () => {
    expect(await ids('cartagena')).toEqual(['megatiendas']);
    expect(await ids('barranquilla')).toEqual(['megatiendas']);
    expect(await ids('santa-marta')).toEqual(['megatiendas']);
    expect(await ids('bogota')).toEqual([]);
    expect(await ids('medellin')).toEqual([]);
  });

  it('entra en la página de producto solo en sus ciudades', () => {
    expect(vtexEn('cartagena').map((s) => s.id)).toContain('megatiendas');
    expect(vtexEn('barranquilla').map((s) => s.id)).toContain('megatiendas');
    expect(vtexEn('santa-marta').map((s) => s.id)).toContain('megatiendas');
    expect(vtexEn('bogota').map((s) => s.id)).not.toContain('megatiendas');
  });

  it('no entra en el inicio ni en las páginas de tienda', () => {
    expect(STORES.map((s) => s.id)).toContain('megatiendas');
    expect(VTEX.map((s) => s.id)).not.toContain('megatiendas');
    expect(TIENDAS.map((t) => t.id)).not.toContain('megatiendas');
  });
});
