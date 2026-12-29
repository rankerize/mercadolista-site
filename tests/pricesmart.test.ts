import { afterEach, describe, expect, it, vi } from 'vitest';
import { searchStores, STORES } from '../src/lib/providers';
import { nombrePricesmart } from '../src/lib/providers/pricesmart';
import { findCity } from '../src/lib/cities';
import { saleMeasure, unitPrice } from '../src/lib/normalize';
import { rutaProducto } from '../src/lib/productoTienda';

// Campos tomados de respuestas reales del buscador (club 6105, Bogotá Salitre).
const doc = (pid: string, title: string, extra: Record<string, unknown> = {}) => ({
  pid, title, slug: `producto-${pid}`, brand: 'Marca', fractionDigits: 2,
  inventory_CO_6105: 'in stock', price_CO_6105: 4950000, sign_price_CO_6105: 4950000, ...extra,
});

const DOCS = [
  doc('292918', 'Diana Arroz Blanco 25 Unidades / 500 g'),
  doc('512192', 'Friko Filetes de Pechuga Fresco Bandeja', { sold_by_weight_CO: 'true', price_CO_6105: 7388040, sign_price_CO_6105: 3190000 }),
  // Este campo viene en pesos; el precio, en centavos.
  doc('111', 'Detergente 5.91 L', { price_CO_6105: 6450000, original_price_without_saving_CO_6105: 79900 }),
  doc('222', 'Huevos AA 30 Unidades', { inventory_CO_6105: 'out of stock' }),
  { pid: '333', title: 'No se vende en este club', slug: 'x' },
];

const buscar = async (ciudad: string) => {
  const pedidas: string[] = [];
  vi.stubGlobal('fetch', vi.fn(async (url: string) => {
    pedidas.push(url);
    return new Response(JSON.stringify({ response: { docs: DOCS } }));
  }));
  const resultados = await searchStores('arroz', findCity(ciudad), 8, (id) => id === 'pricesmart');
  return { resultados, pedidas };
};

afterEach(() => vi.unstubAllGlobals());

describe('PriceSmart', () => {
  it('convierte precios, rebajas y enlaces, y deja fuera lo agotado', async () => {
    const { resultados, pedidas } = await buscar('bogota');
    const [arroz, pechuga, detergente, ...resto] = resultados[0].offers;
    expect(resto).toEqual([]);
    expect(pedidas[0]).toContain('price_CO_6105');
    expect(arroz).toMatchObject({
      price: 49500, list_price: null, ean: null,
      url: 'https://www.pricesmart.com/es-co/producto/producto-292918/292918',
    });
    expect(pechuga).toMatchObject({ price: 73880.4, name: 'Friko Filetes de Pechuga Fresco Bandeja 2316 g' });
    expect(detergente).toMatchObject({ price: 64500, list_price: 79900, savings: 15400 });
    expect(rutaProducto('pricesmart', arroz.url)).toBe('/es-co/producto/producto-292918/292918');
  });

  it('lee bien las medidas de los empaques múltiples', () => {
    const medida = (t: string) => saleMeasure(nombrePricesmart(t), 1000);
    expect(medida('Diana Arroz Blanco 25 Unidades / 500 g')).toMatchObject({ quantity: 12500, basis: 'gramo' });
    expect(medida('Leche 12 Unidades / 1.1 L')).toMatchObject({ quantity: 13200, basis: 'mililitro' });
    expect(medida('Aceite en Spray 2 Unidades 400 mL / 13.5 oz')).toMatchObject({ quantity: 800, basis: 'mililitro' });
    expect(unitPrice(nombrePricesmart('Arroz 25 Unidades / 500 g'), 49500)).toEqual({ amount: 3960, per: 'kg' });
    expect(medida('Huevos AA 50 Unidades')).toMatchObject({ quantity: 50, basis: 'unidad' });
    expect(medida('Arroz Jazmín 9.07 kg / 20 lb')).toMatchObject({ quantity: 9070, basis: 'gramo' });
  });

  it('solo se consulta donde hay club y cada ciudad usa el suyo', async () => {
    expect((await buscar('cartagena')).resultados).toEqual([]);
    expect((await buscar('cali')).pedidas[0]).toContain('price_CO_6102');
    expect(STORES.find((s) => s.id === 'pricesmart')?.cities).toContain('medellin');
  });
});
