import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  parseCanaveral,
  searchCanaveral,
  type CanaveralStoreConfig,
} from '../src/lib/providers/canaveral';
import { findCity } from '../src/lib/cities';
import { saleMeasure, unitPrice } from '../src/lib/normalize';

const CANAVERAL: CanaveralStoreConfig = {
  id: 'canaveral',
  name: 'Supertiendas Cañaveral',
  kind: 'supermercado',
  site: 'https://www.domicilioscanaveral.com',
  client_id: 'CANAVERAL',
  store_reference: '020',
};

// Fixture basada en respuestas reales de https://nextgentheadless.instaleap.io/api/v3 (sucursal 020, Cali).
const FIXTURE_RESPONSE = {
  data: {
    searchProducts: {
      products: [
        {
          sku: '8981',
          name: 'Arroz Diana *5000G',
          price: 23750,
          brand: 'DIANA',
          slug: 'arroz-diana-5000g-8981',
          ean: ['7702511000045'],
          unit: 'un',
          subUnit: 'G',
          subQty: 5000,
          isAvailable: true,
          stock: 116,
          photosUrl: ['https://storage.googleapis.com/stcanaveral-multimedia_ecommerce/e-products/8981.webp'],
          promotion: null,
          categories: [{ name: 'ARROZ' }],
        },
        {
          sku: '19728',
          name: 'Pollo Relleno Bucanero Tajado *450G',
          price: 69500,
          brand: 'BUCANERO',
          slug: 'pollo-relleno-bucanero-tajado-450g-19728',
          ean: ['7700708011805'],
          unit: 'un',
          subUnit: 'G',
          subQty: 450,
          isAvailable: true,
          stock: 5,
          photosUrl: ['https://storage.googleapis.com/stcanaveral-multimedia_ecommerce/e-products/19728.webp'],
          promotion: {
            type: 'specialPrice',
            isActive: true,
            conditions: [{ price: 34750, quantity: 0 }],
          },
          categories: [{ name: 'CARNES MADURADAS' }],
        },
        {
          sku: '2554',
          name: 'Pollo Bucanero Campo Sin Víscera A Granel',
          price: 16200,
          brand: 'BUCANERO',
          slug: 'pollo-bucanero-campo-sin-viscera-a-granel-2554',
          ean: ['2402554'],
          unit: 'kg',
          subUnit: 'G',
          subQty: 1000,
          isAvailable: true,
          stock: 34,
          photosUrl: ['https://storage.googleapis.com/stcanaveral-multimedia_ecommerce/e-products/2554.webp'],
          promotion: null,
          categories: [{ name: 'POLLO' }],
        },
        {
          sku: '99901',
          name: 'Leche Entera Promo 2x *1000Ml',
          price: 5200,
          brand: 'ALQUERIA',
          slug: 'leche-entera-promo-99901',
          ean: ['7702177001004'],
          unit: 'un',
          subUnit: 'ML',
          subQty: 1000,
          isAvailable: true,
          stock: 12,
          photosUrl: [],
          promotion: {
            type: 'nx$',
            isActive: true,
            conditions: [{ price: 9000, quantity: 2 }],
          },
          categories: [{ name: 'LECHES' }],
        },
        {
          sku: '99902',
          name: 'Arroz Agotado *1000G',
          price: 4500,
          brand: 'DIANA',
          slug: 'arroz-agotado-99902',
          ean: ['7702511000014'],
          unit: 'un',
          subUnit: 'G',
          subQty: 1000,
          isAvailable: false,
          stock: 0,
          photosUrl: [],
          promotion: null,
          categories: [{ name: 'ARROZ' }],
        },
      ],
    },
  },
};

afterEach(() => vi.unstubAllGlobals());

describe('Supertiendas Cañaveral', () => {
  it('convierte productos, descuentos specialPrice, granel y EAN-13 y descarta agotados', () => {
    const offers = parseCanaveral(FIXTURE_RESPONSE, CANAVERAL, 8);
    expect(offers).toHaveLength(4);

    const [arroz, polloPromo, polloGranel, lecheNxp] = offers;

    expect(arroz).toEqual({
      store_id: 'canaveral',
      store_name: 'Supertiendas Cañaveral',
      name: 'Arroz Diana *5000G',
      brand: 'DIANA',
      price: 23750,
      list_price: null,
      url: 'https://www.domicilioscanaveral.com/p/arroz-diana-5000g-8981',
      image: 'https://storage.googleapis.com/stcanaveral-multimedia_ecommerce/e-products/8981.webp',
      ean: '7702511000045',
      categories: ['ARROZ'],
      payment_label: null,
      payment_price: null,
      savings: null,
    });

    expect(polloPromo).toMatchObject({
      price: 34750,
      list_price: 69500,
      savings: 34750,
      ean: '7700708011805',
    });

    // PLU interno de 7 dígitos ("2402554") se ignora como EAN; unidad "kg" se agrega para precio unitario.
    expect(polloGranel).toMatchObject({
      name: 'Pollo Bucanero Campo Sin Víscera A Granel 1 kg',
      price: 16200,
      ean: null,
    });

    // Promoción multi-unidad (nx$) no reemplaza el precio por unidad.
    expect(lecheNxp).toMatchObject({
      price: 5200,
      list_price: null,
      savings: null,
      image: null,
    });
  });

  it('permite calcular medida y precio por unidad en productos empacados y a granel', () => {
    const offers = parseCanaveral(FIXTURE_RESPONSE, CANAVERAL, 8);
    const [arroz, , polloGranel] = offers;

    expect(saleMeasure(arroz.name, arroz.price)).toMatchObject({ quantity: 5000, basis: 'gramo' });
    expect(unitPrice(arroz.name, arroz.price)).toEqual({ amount: 4750, per: 'kg' });

    expect(saleMeasure(polloGranel.name, polloGranel.price)).toMatchObject({ quantity: 1000, basis: 'gramo' });
    expect(unitPrice(polloGranel.name, polloGranel.price)).toEqual({ amount: 16200, per: 'kg' });
  });

  it('envía la consulta GraphQL correcta y respeta el límite', async () => {
    const calls: Array<{ url: string; init?: RequestInit }> = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        calls.push({ url, init });
        return new Response(JSON.stringify(FIXTURE_RESPONSE), { status: 200 });
      })
    );

    const offers = await searchCanaveral(CANAVERAL, 'arroz', findCity('cali'), 2);
    expect(offers).toHaveLength(2);
    expect(calls[0].url).toBe('https://nextgentheadless.instaleap.io/api/v3');
    expect(calls[0].init?.method).toBe('POST');

    const body = JSON.parse(String(calls[0].init?.body));
    expect(body.operationName).toBe('SearchProducts');
    expect(body.variables.searchProductsInput).toMatchObject({
      clientId: 'CANAVERAL',
      storeReference: '020',
      search: { query: 'arroz' },
      pageSize: 4,
      currentPage: 1,
    });
  });

  it('lanza error si el servicio responde con estado HTTP de fallo', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('error', { status: 503 })));
    await expect(searchCanaveral(CANAVERAL, 'arroz', findCity('cali'), 4)).rejects.toThrow('HTTP 503');
  });
});
