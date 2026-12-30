import { afterEach, expect, it, vi } from 'vitest';
import { copiaDiaria, esDeHoy } from '../src/lib/copiaDiaria';

afterEach(() => vi.useRealTimers());
const iso = () => new Date().toISOString();

it('se renueva al cambiar el día en Bogotá, no a las 24 horas', async () => {
  vi.useFakeTimers({ now: new Date('2026-12-29T23:50:00-05:00') });
  const consultar = vi.fn(async () => ({ medido_en: iso() }));
  const leer = copiaDiaria('prueba', { medido_en: iso() }, consultar, { adelantar: true });
  await leer();
  expect(consultar).not.toHaveBeenCalled();
  // Pasa la medianoche: se renueva sin que nadie la pida, una sola vez.
  await vi.advanceTimersByTimeAsync(60 * 60_000);
  expect(consultar).toHaveBeenCalledTimes(1);
  expect(esDeHoy((await leer())!.medido_en)).toBe(true);
});

it('si la tienda falla conserva la anterior, y no renueva lo que nadie visita', async () => {
  vi.useFakeTimers({ now: new Date('2026-12-30T08:00:00-05:00') });
  vi.spyOn(console, 'error').mockImplementation(() => {});
  const ayer = { medido_en: '2026-12-29T20:00:00-05:00' };
  const consultar = vi.fn(async () => { throw new Error('caída'); });
  const leer = copiaDiaria('prueba', ayer, consultar, { adelantar: true });
  await vi.advanceTimersByTimeAsync(60 * 60_000);
  expect(consultar).not.toHaveBeenCalled();
  expect(await leer()).toBe(ayer);
});
