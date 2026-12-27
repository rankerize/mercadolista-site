import { describe, expect, it } from 'vitest';
import { filterSlug, filterTitle, matchesFilter, parseName, parseQuery } from '../src/lib/presentation';
import { searchKey, seedSlug, isLoggable } from '../src/lib/searchKeys';
import { SEEDS } from '../src/lib/searchSeeds';
import { relevance } from '../src/lib/normalize';

describe('nombres reales de las tiendas', () => {
  const cases: [string, number | null, string | null, number][] = [
    ['Leche Proleche Deslactosada 6Und 1000ml', 1000, 'ml', 6],
    ['Leche Deslactosada Alqueria 1.3L x6unds', 1300, 'ml', 6],
    ['Leche Colanta Semidescremada 6Und 900ml', 900, 'ml', 6],
    ['Leche deslactosada COLANTA semidescremada (1100  ml)', 1100, 'ml', 1],
    ['Leche Entera Primma x2000ml', 2000, 'ml', 1],
    ['Leche Súper Cremosa Latti X900 Ml', 900, 'ml', 1],
    ['Leche Saborizada Alpin Pack X3 185 Ml', 185, 'ml', 3],
    ['Gaseosa COCA COLA original x6und 250ml (1500  ml)', 250, 'ml', 6],
    ['Cerveza BITBURGER CERVEZA DRIVE SIXPACK (1980  ml)', 330, 'ml', 6],
    ['CERVEZA AGUILA LTA 330ML X12', 330, 'ml', 12],
    ['Arroz Roa 10 x2.5kg', 2500, 'g', 10],
    ['ATUN LOMO AGUA OLIMPICA 160G X3', 160, 'g', 3],
    ['Huevos AA NAPOLES rojo (30  und)', null, null, 30],
    ['Huevo Kikes Rojo AA X12 Unds', null, null, 12],
    ['Papel Higiénico Scott  Premium Triple Hoja 40 metros - 8 rollos', null, null, 8],
    ['Arroz Diana 500 g', 500, 'g', 1],
  ];
  it.each(cases)('%s', (name, size, unit, count) => {
    expect(parseName(name)).toMatchObject({ size, unit, count });
  });

  it('marca los combos para no compararlos', () => {
    expect(parseName('Gasosa COCA COLA original + arroz (3  und)').combo).toBe(true);
  });
});

describe('formas de pedir lo mismo', () => {
  const same = (queries: string[], slug: string) => {
    for (const query of queries) expect(searchKey(query)?.slug, query).toBe(slug);
  };

  it('un litro', () => same(['leche de 1 litro', 'Leche 1L', 'leche 1000 ml', 'litro de leche', 'leche un litro'], 'leche-1-litro'));
  it('paca de seis', () => same(['leche paca de 6', 'leche six pack', 'leche 6 pack', 'six-pack de leche', 'leche x 6', 'leche pack x6'], 'leche-x6'));
  it('tamaño y paca', () => same(['leche 1 litro x6', 'leche 6 x 1l', 'leche six pack 1 litro'], 'leche-1-litro-x6'));
  it('libra y kilo', () => {
    same(['libra de arroz', 'arroz 500 g', 'arroz 1 libra'], 'arroz-500-g');
    same(['arroz por kilo', 'arroz 1 kg'], 'arroz-1-kg');
  });
  it('huevos', () => same(['huevos x30', 'cubeta de huevos', '30 huevos'], 'huevos-x30'));

  it('no inventa pacas en modelos de celular ni en medidas', () => {
    expect(searchKey('poco x6')?.slug).toBe('poco-x6');
    expect(searchKey('iphone 13')?.slug).toBe('iphone-13');
    expect(searchKey('televisor 55 pulgadas')?.slug).toBe('televisor-55-pulgadas');
  });

  it('la URL vuelve a dar la misma página', () => {
    for (const query of ['leche 1 litro x6', 'huevos x30', 'arroz 500 g', 'leche 1100 ml', 'papel higienico x12', 'leche paca']) {
      const slug = searchKey(query)!.slug;
      expect(searchKey(slug.replace(/-/g, ' '))!.slug).toBe(slug);
    }
  });

  it('una unidad suelta no incluye la paca', () => {
    const { filter } = parseQuery('leche 1 litro');
    expect(matchesFilter(parseName('Leche Alqueria 1 L'), filter)).toBe(true);
    expect(matchesFilter(parseName('Leche Alqueria 6Und 1000ml'), filter)).toBe(false);
    expect(matchesFilter(parseName('Leche Alqueria 1100 ml'), filter)).toBe(false);
  });
});

describe('lo que nunca se guarda', () => {
  it('descarta correos, teléfonos, enlaces y textos largos', () => {
    for (const text of ['juan@correo.com', '3001234567', '300 123 45 67', 'http://x.com', 'www.algo.co', 'a'.repeat(61), '<script>', '12']) {
      expect(isLoggable(text), text).toBe(false);
    }
  });
  it('acepta búsquedas normales', () => {
    for (const text of ['leche', 'pañales etapa 3', 'café 500 g', 'televisor 55"'.replace('"', '')]) {
      expect(isLoggable(text), text).toBe(true);
    }
  });
});

describe('el título de cada presentación', () => {
  it('buscado tal cual, lleva a la misma página', () => {
    const filters = [
      { unit: 'ml', size: 1000, pack: null }, { unit: 'ml', size: 2000, pack: null }, { unit: 'ml', size: 1100, pack: 6 },
      { unit: 'ml', size: 1500, pack: null }, { unit: 'g', size: 500, pack: null }, { unit: 'g', size: 2500, pack: null },
      { unit: 'g', size: 1000, pack: null }, { unit: null, size: null, pack: 6 }, { unit: null, size: null, pack: 30 },
      { unit: null, size: null, pack: 0 },
    ] as const;
    for (const seed of SEEDS.filter((s) => s.grocery)) {
      for (const filter of filters) {
        const title = filterTitle(seed.name, filter);
        expect(searchKey(title)?.slug, title).toBe(`${seedSlug(seed)}-${filterSlug(filter)}`);
      }
    }
  });
});

describe('palabras que chocaban con JavaScript', () => {
  it('buscar «constructor» no rompe la consulta', () => {
    expect(relevance('herramientas constructor', 'Kit de herramientas para constructor')).toBe(1);
  });
});
