import { describe, expect, it, vi } from 'vitest';
import { eanDeRuta, eanValido, enlaceProducto } from '../src/lib/enlaceProducto';
import { armarProducto, buscarProducto, esRobot, fichaTecnica, hayCupo, leerVtex } from '../src/lib/producto';
import { consultasDe } from '../src/lib/productoTienda';
import { findCity } from '../src/lib/cities';
import { searchCruzverde } from '../src/lib/providers/cruzverde';
import { STORES } from '../src/lib/providers';

const EAN = '7707284458406';
const store = { id: 'jumbo', name: 'Jumbo', site: 'https://j.co' } as any;
const seller = (id: string, precio: number, hay = 5) => ({ sellerId: id, sellerName: `S${id}`, commertialOffer: { Price: precio, AvailableQuantity: hay } });
const pub = (link: string, sellers: any[], ean = EAN) => ({ productName: 'Café', linkText: link, items: [{ ean, sellers }] });
const en = (tienda: string, precio: number | null, extra = {}) => ({
  tienda, nombreTienda: tienda, nombre: tienda, marca: null, imagenes: [], datos: [] as [string, string][], seccion: null, mercado: false, categoria: null, precio, url: 'u', vendedor: null, ...extra,
});

describe('dirección', () => {
  it('va y vuelve, sin importar el cero inicial', () => {
    expect(enlaceProducto('0840493602639', 'Celular Motorola «G06» 1.8 L')).toBe('/producto/celular-motorola-g06-1-8-l-840493602639');
    expect(eanDeRuta('celular-motorola-840493602639')).toBe('840493602639');
    expect(enlaceProducto(EAN, 'Café', 'cali')).toBe(`/producto/cafe-${EAN}?ciudad=cali`);
  });
  it.each(['7707284458407', '2000000000008', '123', '', null, 'abc'])('rechaza %s', (c) => expect(eanValido(c)).toBeNull());
});

describe('leer una tienda', () => {
  it('prefiere lo que vende la tienda aunque un externo cobre menos', () => {
    expect(leerVtex([pub('a', [seller('9', 50), seller('1', 80)]), pub('b', [seller('1', 70)])], store, EAN)).toMatchObject({ precio: 70, vendedor: null, url: 'https://j.co/b/p' });
  });
  it('nombra al vendedor externo cuando es el único', () => expect(leerVtex([pub('a', [seller('9', 50)])], store, EAN)).toMatchObject({ precio: 50, vendedor: 'S9' }));
  it('distingue agotado de no publicado', () => {
    expect(leerVtex([pub('a', [seller('1', 80, 0)])], store, EAN)?.precio).toBeNull();
    expect(leerVtex([pub('a', [seller('1', 80)], '111')], store, EAN)).toBeNull();
  });
  it('no muestra campos internos', () => {
    expect(fichaTecnica({ allSpecifications: ['SkuData', 'Color', 'IVA', 'TDT', 'Aroma'], SkuData: ['{}'], Color: ['Negro'], IVA: ['5'], TDT: ['Si'], Aroma: ['-'] })).toEqual([['Color', 'Negro'], ['TDT', 'Sí']]);
  });
});

it('ordena de menor a mayor, con externos al final y agotados aparte', () => {
  const p = armarProducto(EAN, [en('exito', 90), en('easy', 10, { vendedor: 'X' }), en('jumbo', 80), en('d1', null)], ['Olímpica'], new Date())!;
  expect(p.precios.map((o) => o.tienda)).toEqual(['jumbo', 'exito', 'easy']);
  expect(p).toMatchObject({ nombre: 'jumbo', agotadas: ['d1'], fallaron: ['Olímpica'] });
  expect(armarProducto(EAN, [], [], new Date())).toBeNull();
});

it('los robots tienen un tope que no gasta el de las personas', () => {
  const t = Date.now() + 1e9;
  expect(Array.from({ length: 11 }, () => hayCupo('robot', t)).filter(Boolean)).toHaveLength(10);
  expect(hayCupo('persona', t)).toBe(true);
  expect(hayCupo('robot', t + 60_000)).toBe(true);
  expect([esRobot('Googlebot/2.1'), esRobot(null), esRobot('Mozilla/5.0 (iPhone)')]).toEqual([true, true, false]);
});

describe('productos sin código de barras', () => {
  const url = 'https://www.homecenter.com.co/homecenter-co/product/582657/panel-tv/582657/';
  it('la dirección dice de qué tienda viene', () => {
    const href = enlaceProducto(null, 'Panel TV 55', 'cali', { tienda: 'homecenter', url })!;
    const u = new URL(href, 'https://x.co');
    expect(u.pathname).toBe('/producto/panel-tv-55');
    expect(Object.fromEntries(u.searchParams)).toEqual({ tienda: 'homecenter', ruta: new URL(url).pathname, ciudad: 'cali' });
    expect(enlaceProducto(null, 'Panel', 'bogota', { tienda: 'homecenter', url: 'nada' })).toBeNull();
  });
  it('con código solo la añade si la tienda no se puede consultar por él', () => {
    expect(enlaceProducto(EAN, 'Café', 'bogota', { tienda: 'exito', url: 'https://www.exito.com/cafe/p' })).toBe(`/producto/cafe-${EAN}`);
    expect(enlaceProducto(EAN, 'Café', 'bogota', { tienda: 'makro', url: 'https://www.makro.com.co/p/cafe' })).toContain('tienda=makro');
  });
  it('lee el producto en su tienda y rechaza direcciones de otro sitio', async () => {
    const item = (id: string, n: string) => ({ productId: id, skuId: id, displayName: n, mediaUrls: ['https://m.co/a'], prices: [{ type: 'INTERNET', priceWithoutFormatting: 249900 }], url: `https://www.homecenter.com.co/homecenter-co/product/${id}/x/${id}/` });
    const red = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => new Response(JSON.stringify({ data: { results: ['1', '2', '3', '4'].map((i) => item(i, `Panel ${i}`)) } })));
    const bogota = findCity('bogota');
    const p = await buscarProducto(null, bogota, 'Mozilla', { tienda: 'homecenter', url: item('2', '').url }, 'panel 2');
    expect(p).toMatchObject({ ean: '', nombre: 'Panel 2', precios: [{ tienda: 'homecenter', precio: 249900 }] });
    expect(p!.similares!.productos).toHaveLength(3);
    red.mockClear();
    expect(await buscarProducto(null, bogota, 'Mozilla', { tienda: 'homecenter', url: 'https://otro.co/a' }, 'panel')).toBeNull();
    expect(red).not.toHaveBeenCalled();
    red.mockRestore();
  });
  it('insiste con búsquedas más cortas', () => {
    expect(consultasDe('cruzverde', '/x/COCV_1.html', 'gamabenceno 0 01 shampoo frasco x 60ml')).toEqual(['gamabenceno 0 01 shampoo frasco x 60ml', 'gamabenceno shampoo frasco', 'gamabenceno']);
    expect(consultasDe('homecenter', '/homecenter-co/product/582657/panel/582657/', 'panel tv')).toContain('582657');
    expect(consultasDe('pricesmart', '/es-co/producto/arroz/123', 'arroz')).toEqual(['123']);
  });
  it('Cruz Verde no recibe consultas de más de 50 letras', async () => {
    const pedidas: string[] = [];
    const red = vi.spyOn(globalThis, 'fetch').mockImplementation(async (u) => {
      pedidas.push(String(u));
      return new Response(JSON.stringify({ hits: [] }), { headers: { 'set-cookie': 'connect.sid=x; Path=/' } });
    });
    await searchCruzverde(STORES.find((s) => s.id === 'cruzverde') as any, 'Shampoo Anticaspa Laorem Limpieza Profunda Fco 400Ml').catch(() => {});
    red.mockRestore();
    const q = pedidas.map((u) => new URL(u).searchParams.get('q')).find(Boolean)!;
    expect(q).toBe('Shampoo Anticaspa Laorem Limpieza Profunda Fco');
  });
});
