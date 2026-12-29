import { beforeEach, expect, it, vi } from 'vitest';
import { ciudadGuardada, guardarCiudad, marcarPreguntada, yaSePregunto } from '../src/scripts/ciudad';

const avisos: string[] = [];
beforeEach(() => {
  const datos = new Map<string, string>();
  avisos.length = 0;
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => datos.get(k) ?? null,
    setItem: (k: string, v: string) => datos.set(k, v),
    removeItem: (k: string) => datos.delete(k),
  });
  vi.stubGlobal('document', { cookie: '', dispatchEvent: (e: CustomEvent<string>) => avisos.push(e.detail) });
});

it('pregunta una sola vez, aunque se cierre sin elegir', () => {
  expect(yaSePregunto()).toBe(false);
  marcarPreguntada();
  expect(yaSePregunto()).toBe(true);
  expect(ciudadGuardada()).toBeNull();
});

it('respeta la ciudad que guardaban las categorías', () => {
  localStorage.setItem('mercadolista_city', 'cali');
  expect(ciudadGuardada()).toBe('cali');
  guardarCiudad('medellin');
  expect(ciudadGuardada()).toBe('medellin');
  expect(localStorage.getItem('mercadolista_city')).toBeNull();
});

it('deja la ciudad en una cookie para el servidor', () => {
  guardarCiudad('cali');
  expect(document.cookie).toContain('ciudad=cali;');
});

it('avisa solo cuando la ciudad cambia', () => {
  guardarCiudad('cali');
  guardarCiudad('cali');
  expect(avisos).toEqual(['cali']);
});
