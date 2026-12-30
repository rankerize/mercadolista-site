import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CATEGORIES, CATALOG_ITEMS } from '../src/lib/catalog';
import { CATEGORIAS_ANTIGUAS, destinoAntiguo } from '../src/lib/categoriasAntiguas';
import { getAllCollections, getCollectionNode } from '../src/lib/collectionTaxonomy';
import { getKeywordCollection } from '../src/lib/keywordCollections';
import { seedSlug } from '../src/lib/searchKeys';
import { SEEDS } from '../src/lib/searchSeeds';
import { getCategoryUrl, getProductUrl } from '../src/lib/slugs';
import { TAX } from '../src/lib/taxonomy';

const FIJAS = new Set(SEEDS.map(seedSlug));
const SECCIONES = ['despensa', 'lacteos', 'frutas', 'carnes', 'cafe', 'aseo', 'cuidado'];

describe('categorías antiguas de mercado', () => {
  it('cada destino existe, no cambia con los precios del día y no vuelve a redirigir', () => {
    const malos = Object.values(CATEGORIAS_ANTIGUAS).filter((url) => {
      const [, tipo, ...resto] = url.split('/');
      const ruta = resto.join('/');
      if (tipo === 'collection') return !FIJAS.has(ruta) && !getKeywordCollection(ruta);
      return getCollectionNode(ruta)?.slugPath !== ruta || destinoAntiguo(ruta) !== null;
    });
    expect(malos).toEqual([]);
  });

  it('no queda ninguna página antigua sin su propio destino', () => {
    const rutas = [
      ...Object.keys(TAX),
      ...CATALOG_ITEMS.map((i) => getProductUrl(i)).filter((u) => u.startsWith('/categoria/')).map((u) => u.slice(11)),
    ].filter((r) => SECCIONES.includes(r.split('/')[0]));
    expect(rutas.filter((r) => !Object.hasOwn(CATEGORIAS_ANTIGUAS, r))).toEqual([]);
    for (const c of CATEGORIES) expect(SECCIONES.some((s) => getCategoryUrl(c.id) === `/categoria/${s}`)).toBe(false);
  });

  it('una ruta desconocida va a su sección y las nuevas no se tocan', () => {
    expect(destinoAntiguo('lacteos/kumis')).toBe('/categoria/alimentos-y-bebidas/lacteos-y-frescos');
    expect(destinoAntiguo('frutas/papa/criolla')).toBe('/collection/papa');
    for (const r of ['tecnologia', 'aseo-y-limpieza/papeles', 'alimentos-y-bebidas/carnes', '']) expect(destinoAntiguo(r)).toBeNull();
  });

  it('Gasfitería es Plomería, con las mismas subcategorías', () => {
    expect(destinoAntiguo('gasfiteria')).toBe('/categoria/plomeria');
    expect(destinoAntiguo('gasfiteria/bombas-de-agua-y-motobombas')).toBe('/categoria/plomeria/bombas-de-agua-y-motobombas');
    expect(getCollectionNode('plomeria')?.childIds).toHaveLength(11);
    expect(getAllCollections().filter((n) => /gasfiter/i.test(n.slugPath + n.name + n.query + n.breadcrumb.join()))).toEqual([]);
  });

  it('la freidora de aire está en Electrohogar y no en Tecnología', () => {
    const freidora = CATALOG_ITEMS.find((i) => i.nombre.startsWith('Freidora'))!;
    expect(getProductUrl(freidora)).toBe('/categoria/electrohogar/electrodomesticos-cocina/freidoras/freidoras-de-aire');
    expect(Object.keys(TAX).filter((r) => r.startsWith('tecnologia/freidora') && !destinoAntiguo(r))).toEqual([]);
  });

  it('el sitemap no las lleva', () => {
    const xml = readFileSync('public/sitemap-categoria.xml', 'utf8');
    expect(xml).not.toContain('gasfiteria');
    expect(xml).toContain('/categoria/plomeria<');
    expect(Object.keys(CATEGORIAS_ANTIGUAS).filter((r) => xml.includes(`/categoria/${r}<`))).toEqual([]);
  });
});
