import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  parseMercamio,
  searchMercamio,
  type MercamioStoreConfig,
} from '../src/lib/providers/mercamio';
import { findCity } from '../src/lib/cities';
import { saleMeasure, unitPrice } from '../src/lib/normalize';

const CALI_OFFICE = '662826745eebe692946dc9a6';
const BOGOTA_OFFICE = '662806b75eebe692946dc9a4';

const MERCAMIO: MercamioStoreConfig = {
  id: 'mercamio',
  name: 'Mercamío',
  kind: 'supermercado',
  site: 'https://www.mercamio.com',
  business_id: 'mercamio',
  offices: {
    cali: CALI_OFFICE,
    bogota: BOGOTA_OFFICE,
  },
};

// Fixture basada en respuestas reales de https://wacoecommerce-js4zy.ondigitalocean.app/api/v1/search/products.
const FIXTURE_RESPONSE = {
  state: 'success',
  data: {
    products: [
      {
        id: '672d520b3de20207df42d446',
        inactive: false,
        withoutStock: false,
        bar_code: '7705536000113',
        title: 'Arroz Blanquita',
        subTitle: '5000 gr',
        brand: 'BLANQUITA',
        main_category_name: 'Granos',
        price: 0,
        price_neto: 0,
        countType: 'units',
        unit_measurement: 'Unidad',
        unit_measurement_pum: 'g',
        photoUrl: 'https://storage.googleapis.com/waco-ecommerce-assets/mercamio/products/672d520b3de20207df42d446.jpeg',
        stock_branch_offices: [
          { id: BOGOTA_OFFICE, price: 21500, price_neto: 21500, discount: 0, quantity_pum: 5000, stock: 10 },
          { id: CALI_OFFICE, price: 20950, price_neto: 20950, discount: 0, quantity_pum: 5000, stock: 10 },
        ],
        offices_ids_with_stock: [CALI_OFFICE, BOGOTA_OFFICE],
      },
      {
        id: '672d520a3de20207df42d3b6',
        inactive: false,
        withoutStock: false,
        bar_code: '7702552000097',
        title: 'Arroz Roa',
        subTitle: '500 gr',
        brand: 'ROA',
        main_category_name: 'Granos',
        price: 0,
        price_neto: 0,
        countType: 'units',
        unit_measurement: 'Unidad',
        unit_measurement_pum: 'g',
        photoUrl: 'https://storage.googleapis.com/waco-ecommerce-assets/mercamio/products/672d520a3de20207df42d3b6.jpeg',
        stock_branch_offices: [
          { id: CALI_OFFICE, price: 2500, price_neto: 2100, discount: 16, quantity_pum: 500, stock: 10 },
        ],
        offices_ids_with_stock: [CALI_OFFICE],
      },
      {
        id: '672d520b3de20207df42e999',
        inactive: false,
        withoutStock: false,
        bar_code: '2401001',
        title: 'Tomate Chonto',
        subTitle: 'Kilos',
        brand: 'MERCAMIO',
        main_category_name: 'Frutas y Verduras',
        price: 0,
        price_neto: 0,
        countType: 'grams',
        unit_measurement: 'Kilogramo',
        unit_measurement_pum: 'g',
        photoUrl: 'https://storage.googleapis.com/waco-ecommerce-assets/mercamio/products/tomate.jpeg',
        stock_branch_offices: [
          { id: CALI_OFFICE, price: 5500, price_neto: 5500, discount: 0, quantity_pum: 1000, stock: 10 },
        ],
        offices_ids_with_stock: [CALI_OFFICE],
      },
      {
        id: '6aa14597d30fa1580a55a4e2',
        inactive: false,
        withoutStock: false,
        bar_code: '7702028312471',
        title: 'Aceite Diana Vegetal Vitamina A Y D',
        subTitle: '2000 ml',
        brand: 'DIANA',
        main_category_name: 'Aceites',
        price: 0,
        price_neto: 0,
        countType: 'units',
        unit_measurement: 'Unidad',
        unit_measurement_pum: 'ml',
        photoUrl: 'https://storage.googleapis.com/waco-ecommerce-assets/mercamio/products/6aa14597d30fa1580a55a4e2.jpeg',
        stock_branch_offices: [
          { id: BOGOTA_OFFICE, price: 21650, price_neto: 21650, discount: 0, quantity_pum: 2000, stock: 10 },
          { id: CALI_OFFICE, price: 0, price_neto: 0, discount: 0, quantity_pum: 2000, stock: 10 },
        ],
        offices_ids_with_stock: [BOGOTA_OFFICE],
      },
    ],
    found: 4,
    page: 1,
    search_time_ms: 36,
  },
};

afterEach(() => vi.unstubAllGlobals());

describe('Mercamío', () => {
  it('extrae precios por sede, descuentos, EAN-13 y descarta productos sin stock en Cali', () => {
    const offers = parseMercamio(FIXTURE_RESPONSE, MERCAMIO, CALI_OFFICE, 8);
    expect(offers).toHaveLength(3);

    const [blanquita, roa, tomate] = offers;

    expect(blanquita).toEqual({
      store_id: 'mercamio',
      store_name: 'Mercamío',
      name: 'Arroz Blanquita 5000 gr',
      brand: 'BLANQUITA',
      price: 20950,
      list_price: null,
      url: 'https://www.mercamio.com/product/672d520b3de20207df42d446',
      image: 'https://storage.googleapis.com/waco-ecommerce-assets/mercamio/products/672d520b3de20207df42d446.jpeg',
      ean: '7705536000113',
      categories: ['Granos'],
      payment_label: null,
      payment_price: null,
      savings: null,
    });

    expect(roa).toMatchObject({
      name: 'Arroz Roa 500 gr',
      price: 2100,
      list_price: 2500,
      savings: 400,
      ean: '7702552000097',
    });

    expect(tomate).toMatchObject({
      name: 'Tomate Chonto 1 kg',
      price: 5500,
      ean: null,
    });
  });

  it('permite calcular medida y precio por kilo para presentaciones y granel', () => {
    const [blanquita, , tomate] = parseMercamio(FIXTURE_RESPONSE, MERCAMIO, CALI_OFFICE, 8);
    expect(saleMeasure(blanquita.name, blanquita.price)).toMatchObject({ quantity: 5000, basis: 'gramo' });
    expect(unitPrice(blanquita.name, blanquita.price)).toEqual({ amount: 4190, per: 'kg' });
    expect(saleMeasure(tomate.name, tomate.price)).toMatchObject({ quantity: 1000, basis: 'gramo' });
    expect(unitPrice(tomate.name, tomate.price)).toEqual({ amount: 5500, per: 'kg' });
  });

  it('consulta la sede de la ciudad y omite ciudades sin cobertura', async () => {
    const calls: Array<{ url: string; headers?: Record<string, string> }> = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        calls.push({ url, headers: init?.headers as Record<string, string> });
        return new Response(JSON.stringify(FIXTURE_RESPONSE), { status: 200 });
      })
    );

    const sinCobertura = await searchMercamio(MERCAMIO, 'arroz', findCity('medellin'), 8);
    expect(sinCobertura).toEqual([]);
    expect(calls).toHaveLength(0);

    const enCali = await searchMercamio(MERCAMIO, 'arroz', findCity('cali'), 2);
    expect(enCali).toHaveLength(2);
    expect(calls[0].url).toContain(`filter%5Boffice_id%5D=${CALI_OFFICE}`);
    expect(calls[0].headers?.['at-business']).toBe('mercamio');
    expect(calls[0].headers?.['x-office']).toBe(CALI_OFFICE);

    const enBogota = await searchMercamio(MERCAMIO, 'aceite', findCity('bogota'), 8);
    expect(enBogota.some((o) => o.name.includes('Aceite Diana'))).toBe(true);
  });
});
