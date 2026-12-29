import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { esPaginaDeCelulares } from '../src/lib/paginasCelulares';

describe('guía de celulares en las categorías', () => {
  it.each([
    'tecnologia/telefonia',
    'tecnologia/telefonia/celulares-y-telefonos',
    'tecnologia/telefonia/celulares-y-telefonos/smartphones',
    'tecnologia/celulares/samsung/galaxy-a/a55',
    'tecnologia/celular-smartphone-128gb',
  ])('sale en %s', (ruta) => expect(esPaginaDeCelulares(ruta)).toBe(true));

  it.each([
    'tecnologia',
    'tecnologia/computadores',
    'tecnologia/televisores-y-video',
    'tecnologia/telefonia/telefonia-fija',
    'tecnologia/telefonia/accesorios-celulares/protector-de-pantalla',
    'tecnologia/telefonia/celulares-y-telefonos/celulares-basicos',
    'tecnologia/telefonia/celulares-y-telefonos/repuestos-de-celulares',
    'tecnologia/celulares/accesorios',
    'tecnologia/celulares/audifonos',
    'cocina-y-bano/griferias/griferia-para-bano/griferia-para-duchas/ducha-telefono',
    'alimentos-y-bebidas',
  ])('no sale en %s', (ruta) => expect(esPaginaDeCelulares(ruta)).toBe(false));
});

it('la plantilla de las PLP tiene un solo H1', () => {
  const plp = readFileSync('src/components/PlpView.astro', 'utf8');
  expect(plp.match(/<h1[\s>]/g)).toHaveLength(1);
});
