import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  LAVAQUITA_STORE,
  extractLaVaquitaEan,
  parseLaVaquita,
  searchLaVaquita,
} from '../src/lib/providers/lavaquita';
import { saleMeasure, unitPrice } from '../src/lib/normalize';

// Fixture tomado de respuestas reales de https://vaquitaexpress.com.co/graphql
const RESPUESTA_REAL = {
  data: {
    products: {
      items: [
        {
          sku: '7707295760000UN',
          name: 'Arroz Orquidea 500G',
          url_key: 'arroz-orquidea-500g',
          url_suffix: '.html',
          stock_status: 'IN_STOCK',
          manufacturer: 877,
          image: {
            url: 'https://vaquitaexpress.com.co/media/catalog/product/cache/9a985f02f7b77ec20de0708cda124010/7/7/7707295760000_1.jpg',
          },
          price_range: {
            minimum_price: {
              regular_price: { value: 2250 },
              final_price: { value: 2250 },
            },
          },
          categories: [{ name: 'Despensa' }, { name: 'Arroz y Granos' }],
        },
        {
          sku: '7709564202372UN',
          name: 'Arroz Federal 1000G Artesano',
          url_key: 'arroz-federal-1000g-artesano',
          url_suffix: '.html',
          stock_status: 'IN_STOCK',
          manufacturer: 126,
          image: {
            url: 'https://vaquitaexpress.com.co/media/catalog/product/placeholder/default/IMG_no_disponible_Mesa_de_trabajo_1_2_1_2.jpg',
          },
          price_range: {
            minimum_price: {
              regular_price: { value: 7750 },
              final_price: { value: 6588 },
            },
          },
          categories: [
            { name: 'Ofertas Imperdibles' },
            { name: 'Despensa' },
            { name: 'Arroz y Granos' },
          ],
        },
        {
          sku: '7702177023815UN',
          name: 'Leche Alquería Semidescremada 100% Leche Alquelitro x 1000ml',
          url_key: 'leche-alqueria-semidescremada-100-leche-alquelitro-x-1000ml',
          url_suffix: '.html',
          stock_status: 'IN_STOCK',
          manufacturer: 113,
          image: {
            url: 'https://vaquitaexpress.com.co/media/catalog/product/cache/9a985f02f7b77ec20de0708cda124010/7/7/7702177023815.jpg',
          },
          price_range: {
            minimum_price: {
              regular_price: { value: 4550 },
              final_price: { value: 4550 },
            },
          },
          categories: [
            { name: 'Lácteos, Huevos y Refrigerados' },
            { name: 'Leches Líquidas' },
          ],
        },
        {
          sku: '1001ARR',
          name: 'Arroz Caribe 500G Arroba',
          url_key: 'arroz-caribe-500g-arroba',
          url_suffix: '.html',
          stock_status: 'IN_STOCK',
          manufacturer: 122,
          image: {
            url: 'https://vaquitaexpress.com.co/media/catalog/product/placeholder/default/IMG_no_disponible_Mesa_de_trabajo_1_2_1_2.jpg',
          },
          price_range: {
            minimum_price: {
              regular_price: { value: 54300 },
              final_price: { value: 54300 },
            },
          },
          categories: [{ name: 'Despensa' }, { name: 'Arroz y Granos' }],
        },
        {
          sku: '7702511000021UN',
          name: 'Arroz Blanco Diana Vitamor x 1000gr (Agotado)',
          url_key: 'arroz-blanco-diana-vitamor-x-1000gr',
          url_suffix: '.html',
          stock_status: 'OUT_OF_STOCK',
          manufacturer: 124,
          image: { url: 'https://vaquitaexpress.com.co/media/catalog/product/x.jpg' },
          price_range: {
            minimum_price: {
              regular_price: { value: 4600 },
              final_price: { value: 4600 },
            },
          },
          categories: [{ name: 'Despensa' }],
        },
      ],
      aggregations: [
        {
          attribute_code: 'manufacturer',
          options: [
            { label: 'ALQUERIA', value: '113' },
            { label: 'CARIBE', value: '122' },
            { label: 'DIANA', value: '124' },
            { label: 'FEDERAL', value: '126' },
            { label: 'ORQUIDEA', value: '877' },
          ],
        },
      ],
    },
  },
};

afterEach(() => vi.unstubAllGlobals());

describe('La Vaquita (Magento 2 GraphQL)', () => {
  it('parsea precios, rebajas, marca desde aggregations, EAN y descarta agotados y placeholders', () => {
    const offers = parseLaVaquita(RESPUESTA_REAL, LAVAQUITA_STORE, 8);
    expect(offers).toHaveLength(4);

    expect(offers[0]).toEqual({
      store_id: 'lavaquita',
      store_name: 'La Vaquita',
      name: 'Arroz Orquidea 500G',
      brand: 'ORQUIDEA',
      price: 2250,
      list_price: null,
      url: 'https://vaquitaexpress.com.co/arroz-orquidea-500g.html',
      image:
        'https://vaquitaexpress.com.co/media/catalog/product/cache/9a985f02f7b77ec20de0708cda124010/7/7/7707295760000_1.jpg',
      ean: '7707295760000',
      categories: ['Despensa', 'Arroz y Granos'],
      payment_label: null,
      payment_price: null,
      savings: null,
    });

    // Con descuento y con imagen placeholder descartada.
    expect(offers[1]).toMatchObject({
      brand: 'FEDERAL',
      price: 6588,
      list_price: 7750,
      savings: 1162,
      image: null,
      ean: '7709564202372',
      url: 'https://vaquitaexpress.com.co/arroz-federal-1000g-artesano.html',
    });

    // Leche Alquería 1000 ml con medida reconocible.
    expect(offers[2]).toMatchObject({
      brand: 'ALQUERIA',
      price: 4550,
      ean: '7702177023815',
    });
    expect(saleMeasure(offers[2].name, offers[2].price)).toMatchObject({
      quantity: 1000,
      basis: 'mililitro',
    });
    expect(unitPrice(offers[0].name, offers[0].price)).toEqual({ amount: 4500, per: 'kg' });

    // SKU interno sin EAN válido queda en null.
    expect(offers[3]).toMatchObject({
      brand: 'CARIBE',
      ean: null,
    });
  });

  it('extrae EAN de SKUs GTIN con sufijo y rechaza códigos internos', () => {
    expect(extractLaVaquitaEan('7707295760000UN')).toBe('7707295760000');
    expect(extractLaVaquitaEan('17700798509838ARR')).toBe('17700798509838');
    expect(extractLaVaquitaEan('1001ARR')).toBeNull();
    expect(extractLaVaquitaEan('AB7707295760000')).toBeNull();
  });

  it('respeta el límite solicitado y consulta /graphql por POST', async () => {
    expect(parseLaVaquita(RESPUESTA_REAL, LAVAQUITA_STORE, 2)).toHaveLength(2);

    const calls: Array<{ url: string; method?: string; body?: string }> = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        calls.push({ url, method: init?.method, body: String(init?.body || '') });
        return new Response(JSON.stringify(RESPUESTA_REAL), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }),
    );

    const offers = await searchLaVaquita(LAVAQUITA_STORE, 'arroz', 6);
    expect(offers).toHaveLength(4);
    expect(calls).toHaveLength(1);
    expect(calls[0].url).toBe('https://vaquitaexpress.com.co/graphql');
    expect(calls[0].method).toBe('POST');
    expect(JSON.parse(calls[0].body!)).toMatchObject({
      variables: { search: 'arroz', pageSize: 12 },
    });
  });
});
