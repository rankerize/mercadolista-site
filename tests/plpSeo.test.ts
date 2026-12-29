import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { esPaginaDeCelulares } from '../src/lib/paginasCelulares';
import { GUIAS, PREGUNTA_PRECIOS, claveGuia } from '../src/lib/guiasDepartamentos';
import { getAllCollections } from '../src/lib/collectionTaxonomy';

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

describe('guías por departamento', () => {
  it('todas las categorías tienen guía', () => {
    const sin = getAllCollections().filter((n) => !claveGuia(n.slugPath)).map((n) => n.slugPath);
    expect(sin).toEqual([]);
  });

  it.each([
    ['tecnologia/audio/audifonos', 'audio'],
    ['tecnologia/celulares/samsung', 'celulares'],
    ['tecnologia/celulares/accesorios', 'tecnologia'],
    ['electrohogar/linea-blanca/lavado', 'lineaBlanca'],
    ['lacteos', 'lacteos'],
    ['no-existe/nada', null],
  ])('%s usa %s', (ruta, clave) => expect(claveGuia(ruta)).toBe(clave));

  it('ninguna pregunta se repite y todas las guías están completas', () => {
    const guias = Object.values(GUIAS);
    const preguntas = guias.flatMap((g) => g.faqs.map((f) => f.question));
    expect(new Set(preguntas).size).toBe(preguntas.length);
    for (const g of guias) {
      expect(g.faqs).toHaveLength(3);
      expect(g.consejos).toHaveLength(3);
    }
  });

  it('no promete tiempo real ni escribe precios', () => {
    expect(JSON.stringify([GUIAS, PREGUNTA_PRECIOS])).not.toMatch(/tiempo real|\$|más barato de Colombia/i);
  });
});
