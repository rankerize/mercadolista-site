import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { esPaginaDeCelulares } from '../src/lib/paginasCelulares';
import { GUIAS, PREGUNTA_PRECIOS, claveGuia } from '../src/lib/guiasDepartamentos';
import { getAllCollections, getCollectionSeo } from '../src/lib/collectionTaxonomy';
import { TAX } from '../src/lib/taxonomy';
import { PRODUCTOS, contenidoColeccion, productoDeColeccion } from '../src/lib/guiasColecciones';
import { seedSlug } from '../src/lib/searchKeys';
import { SEEDS } from '../src/lib/searchSeeds';
import { KEYWORD_COLLECTIONS } from '../src/lib/keywordCollections';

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

it('los H1 llevan solo el nombre; el precio y el país van en el título para Google', () => {
  for (const nodo of getAllCollections()) {
    const seo = getCollectionSeo(nodo);
    expect(seo.h1.endsWith(` ${nodo.name}`)).toBe(true);
    expect(seo.h1).not.toMatch(/Precios? de|en Colombia/);
    expect(seo.titleSeo).toContain('Colombia');
  }
  for (const nodo of Object.values(TAX)) expect(nodo.h1).not.toMatch(/Precio|Colombia|hoy/);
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

describe('texto de las colecciones', () => {
  const fecha = new Date('2026-12-28T09:06:00Z');
  const oferta = (name: string, price: number, store_name: string) => ({ name, price, store_name });
  const armar = (slug: string, nombre: string, ofertas: ReturnType<typeof oferta>[]) =>
    contenidoColeccion({ slug, nombre, ciudad: 'Bogotá', ofertas, fecha })!;

  it('cada producto fijo tiene su texto, sin claves de sobra', () => {
    const fijos = [...SEEDS.map(seedSlug), ...KEYWORD_COLLECTIONS.map((c) => c.slug)];
    expect(fijos.filter((s) => !productoDeColeccion(s))).toEqual([]);
    expect(Object.keys(PRODUCTOS).filter((s) => !fijos.includes(s))).toEqual([]);
  });

  it('un tamaño usa el texto de su producto y una búsqueda parecida no', () => {
    expect(productoDeColeccion('leche-1-litro-x6')).toBe(PRODUCTOS.leche);
    expect(productoDeColeccion('aceite-motor')).toBeNull();
  });

  it('dice la oferta más barata, la ciudad y el día, sin contar otros productos', () => {
    const { faqs, parrafos } = armar('shampoo', 'Shampoo', [
      oferta('Shampoo B 400 ml', 20_000, 'Éxito'), oferta('Shampoo A 400 ml', 15_000, 'Jumbo'),
      oferta('Shampoo Alfombra 800 cc', 4_490, 'Jumbo'), oferta('Cepillo con shampoo', 3_000, 'D1'),
    ]);
    expect(faqs[0].answer).toMatch(/^Shampoo A 400 ml, a \$15\.000 en Jumbo\. Precios de Bogotá del 28 de diciembre\./);
    expect(faqs[1].answer).toContain('Jumbo, $15.000; Éxito, $20.000');
    expect(parrafos[1]).toContain('hay 2 ofertas');
  });

  it('no da precios donde lo más barato es un accesorio o se vende por unidad y por kilo', () => {
    for (const [slug, nombre] of [['celular', 'Celular'], ['nevera', 'Nevera'], ['iphone-15', 'iPhone 15'], ['tomate', 'Tomate']]) {
      const { faqs, parrafos } = armar(slug, nombre, [oferta(`${nombre} estuche`, 9_900, 'Éxito'), oferta(`${nombre} 1 kg`, 900, 'Jumbo')]);
      expect([slug, faqs.length]).toEqual([slug, 4]);
      expect(JSON.stringify([faqs, parrafos])).not.toMatch(/\$\d/);
    }
  });

  it('compara por kilo solo productos sueltos de tamaños distintos y con un dato creíble', () => {
    const arroz = [oferta('Arroz A 500 g', 2500, 'D1'), oferta('Arroz B 1 kg', 4000, 'Éxito'), oferta('Arroz C 5 kg', 21000, 'Jumbo'), oferta('Arroz D 1 kg', 4500, 'Carulla')];
    const segunda = (slug: string, lista = arroz) => armar(slug, 'Arroz', lista).faqs[1];
    expect(segunda('arroz').answer).toContain('Arroz B 1 kg: cuesta $4.000 en Éxito, unos $4.000 por kilo');
    expect(segunda('arroz', [...arroz, oferta('Arroz P x5 und 1000 g', 4100, 'D1')]).answer).toContain('Arroz B 1 kg');
    expect(segunda('arroz', [...arroz, oferta('Arroz E 50 kg', 4000, 'Olímpica')]).question).toContain('en cada tienda');
    expect(segunda('arroz-1-kg').question).toContain('en cada tienda');
  });

  it('una búsqueda sin texto propio no muestra nada', () => {
    expect(armar('aceite-motor', 'Aceite motor', [oferta('Aceite 5W-30', 40000, 'Éxito')])).toBeNull();
  });
});
