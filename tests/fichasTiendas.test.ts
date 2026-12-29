// Si una tienda nueva llega incompleta, falla aquí y no en el sitio. Guía: docs/tecnica/agregar-una-tienda.md
import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CITIES } from '../src/lib/cities';
import { FICHAS } from '../src/lib/fichasTiendas';
import { STORES } from '../src/lib/providers';
import { SEEDS } from '../src/lib/searchSeeds';
import { contenidoTienda, leerMuestra, MUESTRA, porFila, TIENDAS, tiendasEn } from '../src/lib/tiendas';
import { GET } from '../src/pages/llms.txt';

afterEach(() => vi.unstubAllGlobals());

describe.each(FICHAS.map((f) => [f.nombre, f] as const))('ficha de %s', (_, f) => {
  it('tiene todos los datos', () => {
    expect(f.id).toMatch(/^[a-z0-9-]+$/);
    expect(f.sitio).toMatch(/^https:\/\/[^/]+$/);
    expect(f.sello.letra.length).toBeLessThanOrEqual(2);
    for (const color of [f.sello.fondo, f.sello.texto]) expect(color).toMatch(/^#[0-9a-f]{6}$/);
    expect(f.resumen.length).toBeGreaterThan(20);
    expect(f.intro.length).toBeGreaterThan(80);
    expect(f.consejos.length).toBeGreaterThanOrEqual(2);
    expect(f.pregunta[0]).toMatch(/^¿.*\?$/);
    expect(contenidoTienda(TIENDAS.find((t) => t.id === f.id)!, null, null).faqs.length).toBeGreaterThanOrEqual(4);
  });
  it('solo nombra ciudades que existen', () => {
    if (f.ciudades) expect(f.ciudades.length).toBeGreaterThan(0);
    for (const c of f.ciudades ?? []) expect(CITIES.map((x) => x.id)).toContain(c);
  });
  it('sale en llms.txt', async () => {
    expect(await (await GET({} as never)).text()).toContain(`**${f.nombre}**: ${f.resumen}`);
  });
});

describe('fichas de tiendas', () => {
  it('no repiten id, nombre ni texto', () => {
    for (const campo of ['id', 'nombre', 'intro'] as const) expect(new Set(FICHAS.map((f) => f[campo])).size).toBe(FICHAS.length);
  });
  it('el buscador y las páginas usan las mismas tiendas', () => {
    expect(STORES.map((s) => s.id)).toEqual(FICHAS.map((f) => f.id));
    expect(TIENDAS.map((t) => t.id)).toEqual(FICHAS.map((f) => f.id));
    expect(tiendasEn('cartagena').map((t) => t.id)).not.toContain('pricesmart');
  });
  it('el sitemap las toma de las fichas, sin lista propia', () => {
    expect(readFileSync('scripts/generate-sitemap.mjs', 'utf8')).toContain('of FICHAS');
  });
  it('no deja una tienda sola en la última fila', () => {
    for (let n = 6; n <= 40; n++) if (n % 60 !== 1) expect(n % porFila(n)).not.toBe(1);
  });
  it('la muestra busca productos que existen', () => {
    for (const nombre of Object.values(MUESTRA).flat()) expect(SEEDS.map((s) => s.name)).toContain(nombre);
  });
});

describe('leerMuestra', () => {
  it('falla si la tienda no responde, para conservar la copia anterior', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('[]')));
    await expect(leerMuestra(TIENDAS.find((t) => t.id === 'megatiendas')!, 0)).rejects.toThrow('no devolvió productos');
  });
});
