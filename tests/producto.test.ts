import { describe, expect, it } from 'vitest';
import { eanDeRuta, eanValido, enlaceProducto } from '../src/lib/enlaceProducto';
import { armarProducto, esRobot, fichaTecnica, hayCupo, leerVtex } from '../src/lib/producto';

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
