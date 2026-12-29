import { afterEach, beforeEach, expect, it, vi } from 'vitest';

let mod: typeof import('../src/lib/sitemapProductos');
let ruta: typeof import('../src/pages/sitemap-productos.xml');
const filas = [['7707284458406', 'Café Juan Valdez – Cumbre'], ['0840493602639', 'Celular Motorola']];
const ok = (datos: unknown) => new Response(JSON.stringify(datos), { status: 200 });
const pedirXml = () => ruta.GET({} as any) as Promise<Response>;

beforeEach(async () => {
  vi.resetModules();
  vi.useFakeTimers();
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.stubEnv('CATALOGO_URL', 'http://catalogo');
  mod = await import('../src/lib/sitemapProductos');
  ruta = await import('../src/pages/sitemap-productos.xml');
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it('arma la dirección canónica, sin repetidos ni códigos sin página', () => {
  expect(mod.direcciones([...filas, ['840493602639', 'Otro nombre'], ['2000000000008', 'Queso por peso'], ['123', 'Corto']] as any)).toEqual([
    'https://mercadolista.com/producto/cafe-juan-valdez-cumbre-7707284458406',
    'https://mercadolista.com/producto/celular-motorola-840493602639',
  ]);
});

it('responde el XML y consulta la base una sola vez', async () => {
  const fetch = vi.fn(async () => ok(filas));
  vi.stubGlobal('fetch', fetch);
  const [res] = await Promise.all([pedirXml(), pedirXml()]);
  await pedirXml();
  const xml = await res.text();
  expect(res.headers.get('Content-Type')).toContain('application/xml');
  expect(xml.match(/<loc>/g)).toHaveLength(2);
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(fetch).toHaveBeenCalledWith('http://catalogo/rest/v1/rpc/catalogo_sitemap', expect.objectContaining({ method: 'POST' }));
});

it('404 con el catálogo apagado y 503 si falla o viene vacío', async () => {
  vi.stubEnv('CATALOGO_URL', '');
  vi.stubEnv('CATALOGO', '');
  expect((await pedirXml()).status).toBe(404);
  vi.stubEnv('CATALOGO_URL', 'http://catalogo');
  vi.stubGlobal('fetch', vi.fn(async () => new Response('no', { status: 500 })));
  expect((await pedirXml()).status).toBe(503);
  vi.stubGlobal('fetch', vi.fn(async () => ok([])));
  expect((await pedirXml()).status).toBe(503);
});

it('si la base falla después, sirve la lista anterior', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => ok(filas)));
  await pedirXml();
  vi.advanceTimersByTime(7 * 3600_000);
  vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('caída'); }));
  const res = await pedirXml();
  expect(res.status).toBe(200);
  expect(await res.text()).toContain('cafe-juan-valdez');
});
