import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { armarCopia, comparable, leerTienda, pesos, tiendasEn, type PrecioTienda } from '../src/lib/homePrecios';
import { textoAhorro, totales } from '../src/lib/canastaHome';

const CAFE = '7707284458406';
const MOTO = '0840493602639';
const oferta = (sellerId: string, Price: number, AvailableQuantity = 10) => ({ sellerId, commertialOffer: { Price, AvailableQuantity } });
const producto = (ean: string, ...sellers: unknown[]) => ({ linkText: 'algo', items: [{ ean, sellers }] });

describe('leerTienda', () => {
  it('ignora vendedores externos y productos agotados', () => {
    expect(leerTienda([producto(CAFE, oferta('16150', 100), oferta('1', 39480))], 'https://t.co').get(CAFE))
      .toEqual({ precio: 39480, url: 'https://t.co/algo/p' });
    expect(leerTienda([producto(CAFE, oferta('1', 39480, 0))], 'https://t.co').size).toBe(0);
  });
  it('reconoce el código con y sin cero inicial', () => {
    expect(leerTienda([producto('840493602639', oferta('1', 5))], 'x').has(MOTO)).toBe(true);
  });
  it('soporta respuestas raras', () => {
    expect(leerTienda({ error: true }, 'x').size).toBe(0);
    expect(leerTienda([null, {}, producto('999', oferta('1', 5))], 'x').size).toBe(0);
  });
});

it('ordena de menor a mayor y deja por fuera la tienda que no lo vende', () => {
  const h = (precio: number) => new Map([[CAFE, { precio, url: 'u' }]]);
  const copia = armarCopia([['exito', 'Éxito', h(300)], ['jumbo', 'Jumbo', h(200)], ['olimpica', 'Olímpica', new Map()]], new Date(0));
  expect(copia.precios[CAFE].map((p) => p.tienda)).toEqual(['jumbo', 'exito']);
});

it('toma la foto vigente de la tienda de origen', () => {
  const foto = (host: string) => ({ linkText: 'algo', items: [{ ean: CAFE, sellers: [oferta('1', 5)], images: [{ imageUrl: `https://${host}/arquivos/ids/99/cafe.jpg?v=1` }] }] });
  const copia = armarCopia([
    ['jumbo', 'Jumbo', leerTienda([foto('jumbocolombiaio.vteximg.com.br')], 'x')],
    ['exito', 'Éxito', leerTienda([foto('exitocol.vteximg.com.br')], 'x')],
  ], new Date(0));
  expect(copia.imagenes).toEqual({ [CAFE]: 'https://exitocol.vteximg.com.br/arquivos/ids/99-500-500/cafe.jpg?v=1' });
  expect(copia.precios[CAFE][0]).not.toHaveProperty('imagen');
});

it('nombra los empates y da formato a los pesos', () => {
  const p = [['Carulla', 5], ['Éxito', 5], ['Jumbo', 9]].map(([nombre, precio]) => ({ nombre, precio }) as PrecioTienda);
  expect(tiendasEn(p, 5)).toBe('Carulla y Éxito');
  expect(tiendasEn(p, 9)).toBe('Jumbo');
  expect(pesos(1624285)).toBe('$1.624.285');
  expect(comparable({ ean: '1', nombre: '', imagen: '', precios: p.slice(0, 2) })).toBe(false);
});

it('suma la canasta por tienda y con lo más barato de cada una', () => {
  const t = totales([{ ean: 'a', p: { x: 10, y: 20 } }, { ean: 'b', p: { x: 30, y: 5 } }], [{ id: 'x', nombre: 'X' }, { id: 'y', nombre: 'Y' }]);
  expect(t.primera).toMatchObject({ id: 'y', total: 25 });
  expect(t.ultima.total).toBe(40);
  expect(t.mezcla).toBe(15);
});

it('dice cuánto se ahorra sin anunciar «$0 menos»', () => {
  const tiendas = [{ id: 'x', nombre: 'X' }, { id: 'y', nombre: 'Y' }];
  const texto = (...p: [number, number][]) => textoAhorro(totales(p.map(([x, y], i) => ({ ean: String(i), p: { x, y } })), tiendas), pesos);
  expect(texto([10, 20], [30, 5])).toBe('$10 menos que todo en Y y $25 menos que todo en X.');
  expect(texto([10, 20], [5, 30])).toBe('Hoy todo está más barato en X: $35 menos que en Y.');
  expect(texto([10, 10])).toBe('Este mercado cuesta lo mismo en las cuatro tiendas.');
});

describe('preciosHome', () => {
  beforeEach(() => { vi.resetModules(); vi.spyOn(console, 'error').mockImplementation(() => {}); });
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); vi.restoreAllMocks(); vi.doUnmock('../src/data/home-precios.json'); });

  const cargar = async (horas: number) => {
    vi.doMock('../src/data/home-precios.json', () => ({
      default: { medido_en: new Date(Date.now() - horas * 3_600_000).toISOString(), precios: {} },
    }));
    return (await import('../src/lib/homePrecios')).preciosHome;
  };

  it('no consulta las tiendas si la copia es de hoy', async () => {
    const red = vi.fn();
    vi.stubGlobal('fetch', red);
    expect(await (await cargar(1))('bogota')).not.toBeNull();
    expect(red).not.toHaveBeenCalled();
  });
  it('si las tiendas fallan muestra la copia anterior, y a los 7 días la oculta', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('sin red')));
    expect(await (await cargar(72))('bogota')).not.toBeNull();
    vi.resetModules();
    expect(await (await cargar(200))('bogota')).toBeNull();
  });
  it('consulta la zona de la ciudad pedida y no mezcla ciudades', async () => {
    vi.doMock('../src/data/home-cali.json', () => ({
      default: { precios: { medido_en: new Date(Date.now() - 72 * 3_600_000).toISOString(), precios: {} } },
    }));
    const red = vi.fn((_url: string) => Promise.reject(new Error('sin red')));
    vi.stubGlobal('fetch', red);
    const preciosHome = await cargar(1);
    await preciosHome('cali');
    const zonas = red.mock.calls.map(([url]) => url).filter((u) => u.includes('/regions'));
    expect(zonas.length).toBeGreaterThan(0);
    expect(zonas.every((u) => u.includes('postalCode=76001'))).toBe(true);
    vi.doUnmock('../src/data/home-cali.json');
  });
  it('renueva la copia vieja con lo que responden las tiendas', async () => {
    const alkosto = { code_string: CAFE, name_text_es: 'Café', lowestprice_double: 700, instockflag_boolean: true };
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      if (url === 'https://www.alkosto.com/') {
        return new Response(`appId:"ABCDEFGH12",apiKey:"${'a'.repeat(40)}",indexName:"indexPRD"`);
      }
      if (url.includes('algolia')) return Response.json({ hits: [alkosto] });
      return Response.json(url.includes('/regions') ? [{ id: 'r', sellers: [{}] }] : [producto(CAFE, oferta('1', 777))]);
    }));
    const datos = await (await cargar(200))('bogota');
    expect(datos?.productos.get(CAFE)?.precios.map((p) => p.precio)).toEqual([700, 777, 777, 777, 777]);
  });
});
