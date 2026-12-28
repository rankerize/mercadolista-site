import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// Firestore simulado en memoria: solo lo que usan los endpoints de alertas.
const docs = new Map<string, Record<string, any>>();
const leer = (v: any) => (v instanceof Date ? { toMillis: () => v.getTime(), fecha: v } : v);
const referencia = (id: string) => ({
  get: async () => ({ exists: docs.has(id), get: (campo: string) => leer(docs.get(id)?.[campo]) }),
  set: async (datos: Record<string, any>, { mergeFields }: { mergeFields: string[] }) => {
    const previo = docs.get(id) ?? {};
    docs.set(id, { ...previo, ...Object.fromEntries(mergeFields.map((c) => [c, datos[c]])) });
  },
  update: async (datos: Record<string, any>) => {
    if (!docs.has(id)) throw new Error('no existe');
    docs.set(id, { ...docs.get(id), ...datos });
  },
  delete: async () => void docs.delete(id),
});
const consulta = (campo: string, valor: unknown) => {
  const get = async () => {
    const lista = [...docs].filter(([, d]) => d[campo] === valor).map(([id]) => ({
      ref: referencia(id),
      get: (c: string) => leer(docs.get(id)?.[c]),
    }));
    return { empty: lista.length === 0, size: lista.length, docs: lista };
  };
  return { get, limit: () => ({ get }) };
};
vi.mock('../src/lib/firebaseAdmin', () => ({
  getAdminDb: () => ({
    collection: () => ({ doc: referencia, where: (c: string, _op: string, v: unknown) => consulta(c, v) }),
  }),
}));

const getResults = vi.fn();
vi.mock('../src/lib/searchCache', () => ({ getResults: (...a: unknown[]) => getResults(...a) }));

import { POST as alta } from '../src/pages/api/alertas/index';
import { POST as confirmar } from '../src/pages/api/alertas/confirmar';
import { POST as baja } from '../src/pages/api/alertas/baja';
import { POST as enviar } from '../src/pages/api/alertas/enviar';

const correos: any[] = [];
let resendFalla = false;
let ip = 0;

const llamar = async (ruta: any, body: unknown, headers: Record<string, string> = {}) => {
  const request = new Request('https://mercadolista.com/api', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-forwarded-for': `10.0.0.${++ip}`, ...headers },
    body: JSON.stringify(body),
  });
  const res: Response = await ruta({ request });
  return { status: res.status, body: await res.json() };
};
const pedir = (categorias: string[], precioMax: number | null = null) =>
  llamar(alta, { email: 'ana@example.com', categorias, precioMax, consentimiento: true });
const tokenDe = (correo: any, tipo: string) => correo.text.match(new RegExp(`${tipo}=([a-f0-9]{48})`))[1];
const correr = () => llamar(enviar, {}, { Authorization: 'Bearer secreto' });
const doc = () => [...docs.values()][0];

beforeEach(() => {
  docs.clear();
  correos.length = 0;
  resendFalla = false;
  vi.useFakeTimers({ now: new Date('2027-01-10T12:00:00Z'), toFake: ['Date'] });
  vi.stubEnv('RESEND_API_KEY', 'prueba');
  vi.stubEnv('CRON_SECRET', 'secreto');
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.stubGlobal('fetch', async (_url: string, init: RequestInit) => {
    if (resendFalla) return new Response('caído', { status: 500 });
    correos.push(...[JSON.parse(init.body as string)].flat());
    return new Response('{}');
  });
  getResults.mockReset().mockResolvedValue({
    report: { offers: [
      { store_name: 'Jumbo', name: 'Leche cara', price: 9000, url: 'https://x.test/1' },
      { store_name: 'D1', name: 'Leche barata', price: 3000, url: 'https://x.test/2' },
    ] },
  });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('alertas de principio a fin', () => {
  it('no envía ofertas hasta confirmar, y la baja borra los datos', async () => {
    expect((await pedir(['lacteos/leche'], 5000)).status).toBe(200);
    expect(correos).toHaveLength(1);
    expect((await correr()).body.enviados).toBe(0);

    const token = tokenDe(correos[0], 'confirmar');
    expect((await llamar(confirmar, { token })).status).toBe(200);
    expect((await llamar(confirmar, { token })).status).toBe(400); // un solo uso

    expect((await correr()).body).toMatchObject({ enviados: 1, errores: 0 });
    expect(correos[1].text).toContain('Leche barata');
    expect(correos[1].text).not.toContain('Leche cara');
    expect((await correr()).body.enviados).toBe(0); // no repite el mismo día

    expect((await llamar(baja, { token: tokenDe(correos[1], 'baja') })).status).toBe(200);
    expect(docs.size).toBe(0);
  });

  it('un tercero no puede cambiar las preferencias de un suscriptor activo', async () => {
    await pedir(['lacteos/leche'], 5000);
    await llamar(confirmar, { token: tokenDe(correos[0], 'confirmar') });

    vi.advanceTimersByTime(11 * 60_000);
    await pedir(['lacteos/huevos']);
    expect(doc()).toMatchObject({ estado: 'activa', categorias: ['lacteos/leche'], precioMax: 5000 });

    // El dueño del correo sí puede aceptar el cambio.
    await llamar(confirmar, { token: tokenDe(correos[1], 'confirmar') });
    expect(doc()).toMatchObject({ estado: 'activa', categorias: ['lacteos/huevos'], precioMax: null });
  });

  it('no llena de correos de confirmación el buzón de nadie', async () => {
    const primera = await pedir(['lacteos/leche']);
    const segunda = await pedir(['lacteos/leche']);
    expect(segunda).toEqual(primera);
    expect(correos).toHaveLength(1);
  });

  it('si Resend falla, permite reintentar de inmediato y no marca como enviado', async () => {
    resendFalla = true;
    expect((await pedir(['lacteos/leche'])).status).toBe(500);
    resendFalla = false;
    expect((await pedir(['lacteos/leche'])).status).toBe(200);
    await llamar(confirmar, { token: tokenDe(correos[0], 'confirmar') });

    resendFalla = true;
    expect(await correr()).toMatchObject({ status: 502, body: { enviados: 0, errores: 1 } });
    resendFalla = false;
    expect((await correr()).body.enviados).toBe(1);
  });

  it('usa las búsquedas guardadas y consulta cada categoría una sola vez', async () => {
    for (const email of ['a@example.com', 'b@example.com']) {
      await llamar(alta, { email, categorias: ['lacteos/leche'], consentimiento: true });
    }
    for (const c of [...correos]) await llamar(confirmar, { token: tokenDe(c, 'confirmar') });
    expect((await correr()).body.enviados).toBe(2);
    expect(getResults).toHaveBeenCalledTimes(1);
  });

  it('rechaza el envío sin el secreto y los cuerpos inválidos', async () => {
    expect((await llamar(enviar, {}, { Authorization: 'Bearer otro' })).status).toBe(401);
    expect((await llamar(alta, null)).status).toBe(400);
    expect((await llamar(baja, { token: 'x' })).status).toBe(400);
  });
});
