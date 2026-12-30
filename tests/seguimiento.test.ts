import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../src/lib/firebaseAdmin', () => import('./firestoreFalso'));
const precioActual = vi.fn();
vi.mock('../src/lib/productoTienda', async (original) => ({
  ...(await original<typeof import('../src/lib/productoTienda')>()),
  precioActual: (...a: unknown[]) => precioActual(...a),
}));

const masBarato = vi.fn();
vi.mock('../src/lib/producto', () => ({ masBaratoEntreTiendas: (...a: unknown[]) => masBarato(...a) }));
import { colecciones } from './firestoreFalso';
import { rutaProducto } from '../src/lib/productoTienda';
import { bajoLoSuficiente, claveCorreo } from '../src/lib/seguimiento';
import { POST as mias } from '../src/pages/api/alertas/mias';
import { POST as seguir } from '../src/pages/api/alertas/seguir';
import { POST as confirmar } from '../src/pages/api/alertas/confirmar';
import { POST as baja } from '../src/pages/api/alertas/baja';
import { POST as revisar } from '../src/pages/api/alertas/seguimientos';

const docs = colecciones.alertas_seguimientos;
const correos: any[] = [];
const precios: Record<string, number | null> = {};
let resendFalla = false;
let ip = 0;

const llamar = async (ruta: any, body: unknown, headers: Record<string, string> = {}) => {
  const request = new Request('https://mercadolista.com/api', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-forwarded-for': `10.1.0.${++ip}`, ...headers },
    body: JSON.stringify(body),
  });
  const res: Response = await ruta({ request });
  return { status: res.status, body: await res.json() };
};
const url = (p: string) => `https://www.d1.com.co/${p}/p`;
const pedir = (p: string, extra = {}) =>
  llamar(seguir, { email: 'Ana@example.com', store_id: 'd1', url: url(p), name: p, ciudad: 'bogota', consentimiento: true, ...extra });
const correr = async () => (await llamar(revisar, {}, { Authorization: 'Bearer secreto' })).body;
const tokenDe = (correo: any, tipo: string) => correo.text.match(new RegExp(`${tipo}=([a-f0-9]{48})`))[1];
const confirmarUltimo = () => llamar(confirmar, { token: tokenDe(correos.at(-1), 'confirmar') });
const seguidos = () => Object.values([...docs.values()][0]?.productos ?? {}) as any[];

beforeEach(() => {
  docs.clear();
  correos.length = 0;
  resendFalla = false;
  Object.keys(precios).forEach((k) => delete precios[k]);
  Object.assign(precios, { leche: 10000, arroz: 5000 });
  vi.stubEnv('RESEND_API_KEY', 'prueba');
  vi.stubEnv('CRON_SECRET', 'secreto');
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.stubGlobal('fetch', async (_url: string, init: RequestInit) => {
    if (resendFalla) return new Response('caído', { status: 500 });
    correos.push(...[JSON.parse(init.body as string)].flat());
    return new Response('{}');
  });
  precioActual.mockReset().mockImplementation(async (p: any) => {
    const nombre = p.url.split('/').at(-2);
    return precios[nombre] ? { store_id: 'd1', store_name: 'D1', name: nombre, url: p.url, price: precios[nombre] } : null;
  });
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('seguir un producto', () => {
  it('avisa solo al bajar 20 % y no repite el aviso', async () => {
    await pedir('leche');
    precios.leche = 5000;
    expect((await correr()).enviados).toBe(0); // sin confirmar no se envía nada
    precios.leche = 10000;
    expect((await confirmarUltimo()).status).toBe(200);

    precios.leche = 8100;
    expect((await correr()).enviados).toBe(0);
    precios.leche = 8000;
    expect((await correr()).enviados).toBe(1);
    expect(correos.at(-1).subject).toContain('Bajó 20 %');
    expect((await correr()).enviados).toBe(0);

    precios.leche = 6400; // otro 20 % sobre el precio ya avisado
    expect((await correr()).enviados).toBe(1);
  });

  it('un producto que sube y vuelve a su precio no es una bajada', async () => {
    await pedir('leche');
    await confirmarUltimo();
    for (const p of [20000, 10000]) {
      precios.leche = p;
      expect((await correr()).enviados).toBe(0);
    }
  });

  it('si está agotado o la tienda falla, se sigue revisando otro día', async () => {
    await pedir('leche');
    await confirmarUltimo();
    precios.leche = null;
    expect(await correr()).toMatchObject({ ok: true, sinPrecio: 1, enviados: 0 });
    precioActual.mockRejectedValueOnce(new Error('caída'));
    expect(await correr()).toMatchObject({ ok: true, sinPrecio: 1 });
    precios.leche = 7000;
    expect((await correr()).enviados).toBe(1);
  });

  it('el navegador que confirmó el correo no vuelve a confirmar; los demás sí', async () => {
    await pedir('leche');
    const { clave, email } = (await confirmarUltimo()).body;
    expect(email).toBe('ana@example.com');
    await pedir('arroz', { clave });
    expect(correos).toHaveLength(1);
    expect(seguidos()).toHaveLength(2);

    precios.pan = 3000;
    await pedir('pan', { clave: claveCorreo('otra@example.com') });
    expect(correos).toHaveLength(2); // pide confirmar
    expect(seguidos()).toHaveLength(2);
  });

  it('varios productos seguidos comparten la confirmación, sin llenar el buzón', async () => {
    await pedir('leche');
    await pedir('arroz');
    expect(correos).toHaveLength(1);
    await confirmarUltimo();
    expect(seguidos()).toHaveLength(2);
    precios.leche = 5000;
    precios.arroz = 2500;
    expect((await correr()).enviados).toBe(1);
    expect(correos.at(-1).subject).toBe('Bajaron 2 productos que sigues');
  });

  it('usa el precio de la tienda, limita la cantidad y rechaza otras direcciones', async () => {
    await pedir('leche', { price: 999999 });
    const { clave } = (await confirmarUltimo()).body;
    expect(seguidos()[0].base).toBe(10000);
    for (let i = 0; i < 19; i++) {
      precios[`p${i}`] = 1000;
      expect((await pedir(`p${i}`, { clave })).status).toBe(200);
    }
    expect((await pedir('arroz', { clave })).status).toBe(409);
    expect(seguidos()).toHaveLength(20);
    expect((await pedir('x', { url: 'https://malo.test/x/p' })).status).toBe(422);
    expect((await pedir('leche', { consentimiento: false })).status).toBe(422);
  });

  it('se puede dejar uno o dejar todos', async () => {
    await pedir('leche');
    await pedir('arroz');
    await confirmarUltimo();
    precios.leche = 5000;
    await correr();
    const token = tokenDe(correos.at(-1), 'baja');
    const producto = correos.at(-1).html.match(/producto=([a-f0-9]{16})/)[1];
    await llamar(baja, { token, producto });
    expect(seguidos().map((p) => p.name)).toEqual(['arroz']);
    await llamar(baja, { token });
    expect(docs.size).toBe(0);
  });

  it('si el correo falla, reintenta en la siguiente revisión', async () => {
    await pedir('leche');
    await confirmarUltimo();
    precios.leche = 5000;
    resendFalla = true;
    expect(await correr()).toMatchObject({ ok: false, errores: 1 });
    resendFalla = false;
    expect((await correr()).enviados).toBe(1);
  });

  it('la revisión exige la clave', async () => {
    expect((await llamar(revisar, {}, { Authorization: 'Bearer otro' })).status).toBe(401);
  });
});

describe('con sesión de Google', () => {
  it('activa el aviso sin correo de confirmación', async () => {
    const { body } = await pedir('leche', { idToken: 'sesion:ana@example.com' });
    expect(body.clave).toBe(claveCorreo('ana@example.com'));
    expect(correos).toHaveLength(0);
    expect([...docs.values()][0].estado).toBe('activa');
  });

  it('pide confirmar si la sesión es de otro correo', async () => {
    await pedir('leche', { idToken: 'sesion:otra@example.com' });
    expect(correos).toHaveLength(1);
  });
});

describe('condición elegida', () => {
  const sesion = { idToken: 'sesion:ana@example.com' };
  const guardado = () => Object.values<any>([...docs.values()][0].productos)[0];

  it('guarda el porcentaje y permite cambiar a un precio sin mover el de partida', async () => {
    await pedir('leche', { ...sesion, porcentaje: 10 });
    const antes = guardado().base;
    expect(guardado().porcentaje).toBe(10);
    const { body } = await pedir('leche', { ...sesion, meta: antes - 1 });
    expect(body.mensaje).toContain('cuando esté en');
    expect(guardado()).toMatchObject({ base: antes, meta: antes - 1, porcentaje: null });
  });

  it('rechaza un precio que ya se cumple', async () => {
    const { body } = await pedir('leche', { ...sesion, meta: 99_999_999 });
    expect(body.ok).toBe(false);
  });

  it('aplica cada regla', () => {
    expect(bajoLoSuficiente(10_000, 9_000, { porcentaje: 10 })).toBe(true);
    expect(bajoLoSuficiente(10_000, 9_001, { porcentaje: 10 })).toBe(false);
    expect(bajoLoSuficiente(10_000, 9_500, { meta: 9_500 })).toBe(true);
    expect(bajoLoSuficiente(10_000, 9_501, { meta: 9_500 })).toBe(false);
    expect(bajoLoSuficiente(9_500, 9_500, { meta: 9_500 })).toBe(false);
  });
});

describe('en cualquier tienda', () => {
  const sesion = { idToken: 'sesion:ana@example.com', general: true, ean: '7701234567890' };
  const en = (tienda: string, precio: number) => ({ tienda, nombre: tienda.toUpperCase(), precio, url: `https://${tienda}.test/p` });
  const hay = (...precios: ReturnType<typeof en>[]) => masBarato.mockResolvedValue({ mejor: precios[0], precios });

  it('parte del precio más bajo y avisa nombrando la tienda donde bajó', async () => {
    hay(en('jumbo', 9000), en('d1', 10000));
    await pedir('leche', sesion);
    expect(Object.values<any>([...docs.values()][0].productos)[0]).toMatchObject({ base: 9000, general: true });
    hay(en('exito', 6000), en('d1', 10000));
    await correr();
    expect(correos).toHaveLength(1);
    expect(correos[0].text).toContain('EXITO');
    expect(correos[0].text).toContain('https://exito.test/p');
  });

  it('no acepta un código que la tienda elegida no tiene', async () => {
    hay(en('jumbo', 9000));
    const { body } = await pedir('leche', sesion);
    expect(body.ok).toBe(false);
  });
});

describe('mis alertas', () => {
  const sesion = { idToken: 'sesion:ana@example.com' };
  const ver = async (extra = {}) => (await llamar(mias, { ...sesion, ...extra })).body;

  it('lista lo que sigue la sesión y al quitar lo último borra el correo', async () => {
    await pedir('leche', sesion);
    await pedir('arroz', sesion);
    const { productos } = await ver();
    expect(productos.map((p: any) => p.name).sort()).toHaveLength(2);
    expect((await ver({ quitar: productos[0].id })).productos).toHaveLength(1);
    expect((await ver({ quitar: productos[1].id })).productos).toHaveLength(0);
    expect(docs.size).toBe(0);
  });

  it('da el precio deseado y el de hoy', async () => {
    await pedir('leche', { ...sesion, porcentaje: 10 });
    const [alerta] = (await ver()).productos;
    expect(alerta.deseado).toBe(Math.floor(alerta.base * 0.9));
    const { hoy } = await ver({ precioDe: alerta.id });
    expect(hoy.precio).toBe(alerta.base);
  });

  it('sin sesión no muestra nada', async () => {
    await pedir('leche', sesion);
    expect((await llamar(mias, {})).body.ok).toBe(false);
    expect((await ver({ idToken: 'sesion:otra@example.com' })).productos).toEqual([]);
  });
});

describe('reglas', () => {
  it('compara sin errores de redondeo', () => {
    expect(bajoLoSuficiente(3490, 2792)).toBe(true);
    expect(bajoLoSuficiente(3490, 2793)).toBe(false);
    expect(bajoLoSuficiente(3490, 0)).toBe(false);
  });

  it('solo acepta direcciones de producto de cada tienda', () => {
    expect(rutaProducto('d1', 'https://www.d1.com.co/leche/p?x=1')).toBe('/leche/p');
    expect(rutaProducto('d1', 'https://www.exito.com/leche/p')).toBeNull();
    expect(rutaProducto('d1', 'https://www.d1.com.co.malo.test/leche/p')).toBeNull();
    expect(rutaProducto('d1', 'https://www.d1.com.co/api/otra/cosa')).toBeNull();
    expect(rutaProducto('falabella', 'https://www.falabella.com.co/falabella-co/product/123/Nombre')).toBe('/falabella-co/product/123/Nombre');
    expect(rutaProducto('nada', 'https://www.d1.com.co/leche/p')).toBeNull();
  });
});
