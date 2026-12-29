import { expect, it } from 'vitest';
import { CIUDADES_HOME, ciudadHome } from '../src/lib/ciudadesHome';
import { CITIES } from '../src/lib/cities';
import barranquilla from '../src/data/home-barranquilla.json';
import cali from '../src/data/home-cali.json';
import medellin from '../src/data/home-medellin.json';

it('usa Bogotá cuando la ciudad no tiene precios propios o no existe', () => {
  expect(ciudadHome('cali')).toBe('cali');
  expect(ciudadHome('pereira')).toBe('bogota');
  expect(ciudadHome('<script>')).toBe('bogota');
  expect(ciudadHome(undefined)).toBe('bogota');
});

it('solo ofrece ciudades del catálogo', () => {
  for (const c of CIUDADES_HOME) expect(CITIES.some((x) => x.id === c)).toBe(true);
});

it.each(Object.entries({ medellin, cali, barranquilla }))('%s arranca con todas las secciones', (_, copia) => {
  expect(Object.values(copia.precios.precios).filter((p) => p.length > 1).length).toBeGreaterThan(8);
  expect(copia.portales.portales.length).toBeGreaterThan(5);
  expect(copia.vitrinas.celulares.length).toBeGreaterThan(0);
  expect(copia.basicos.basicos.length).toBeGreaterThan(3);
});
