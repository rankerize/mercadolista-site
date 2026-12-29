import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  type HomecenterStoreConfig,
  parseHomecenter,
  searchHomecenter,
} from '../src/lib/providers/homecenter';
import { findCity } from '../src/lib/cities';

const STORE: HomecenterStoreConfig = {
  id: 'homecenter',
  name: 'Homecenter',
  kind: 'hogar',
  site: 'https://www.homecenter.com.co',
};

// Fixture basada en respuestas reales de https://www.homecenter.com.co/s/search/v1/soco/
const SEARCH_FIXTURE = {
  data: {
    endPoints: {
      media: { url: 'https://homecenterco.scene7.com/is/image//SodimacCO/' },
    },
    results: [
      {
        productId: '554217',
        merchantCategoryId: '0209040402',
        skuId: '554217',
        displayName:
          'Kit Taladro Percutor 1/2 pulgada 20V Max Brushless con 1 Batería 2ah + Cargador + Bolso Dewalt',
        brand: 'Dewalt',
        model: 'DCD7781D1-B3',
        media: { id: '554217', type: 'SKU' },
        prices: [
          { label: '', type: 'INTERNET', symbol: '$', price: '434.900', unit: 'Und', priceWithoutFormatting: 434900 },
          { label: 'Normal', type: 'NORMAL', symbol: '$', price: '699.900', unit: 'Und', priceWithoutFormatting: 699900 },
        ],
        mediaUrls: [
          'https://media.falabella.com/sodimacCO/554217/public',
          'https://media.falabella.com/sodimacCO/554217_1/public',
        ],
      },
      {
        productId: '707195',
        merchantCategoryId: '0209040402',
        skuId: '707195',
        displayName: 'Kit Taladro Percutor Inalámbrico 3/8 Pulgadas 12v Con 44 Accesorios Bauker',
        brand: 'Bauker',
        media: { id: '707195', type: 'SKU' },
        prices: [
          { label: '', type: 'CMR', symbol: '$', price: '259.900', unit: 'Und', priceWithoutFormatting: 259900 },
          { label: 'Normal', type: 'NORMAL', symbol: '$', price: '269.900', unit: 'Und', priceWithoutFormatting: 269900 },
        ],
        mediaUrls: [],
      },
      {
        productId: '906129',
        merchantCategoryId: '0417010101',
        skuId: '906129',
        displayName:
          'Silla de Escritorio Arnold Ergonómica Ejecutiva Giratoria 73x121,5x69 cm Café con Base Cromada Just Home Collection',
        brand: 'Just Home Collection',
        media: { id: '906129', type: 'SKU' },
        prices: [
          { label: '', type: 'NORMAL', symbol: '$', price: '599.900', unit: 'Und', priceWithoutFormatting: 599900 },
        ],
        mediaUrls: ['https://media.falabella.com/sodimacCO/906129/public'],
      },
      // Sin precio público: debe descartarse
      {
        productId: '999001',
        skuId: '999001',
        displayName: 'Producto sin precio',
        brand: 'Genérica',
        prices: [],
        mediaUrls: [],
      },
      // Solo precio CMR (sin precio para cualquier medio de pago): debe descartarse
      {
        productId: '999002',
        skuId: '999002',
        displayName: 'Producto exclusivo tarjeta',
        brand: 'Genérica',
        prices: [{ label: '', type: 'CMR', symbol: '$', price: '100.000', unit: 'Und', priceWithoutFormatting: 100000 }],
        mediaUrls: [],
      },
      // Agotado explícitamente: debe descartarse
      {
        productId: '999003',
        skuId: '999003',
        displayName: 'Taladro agotado',
        brand: 'Dewalt',
        isAvailable: false,
        prices: [{ label: '', type: 'NORMAL', symbol: '$', price: '299.900', unit: 'Und', priceWithoutFormatting: 299900 }],
        mediaUrls: [],
      },
    ],
  },
};

const REDIRECT_FIXTURE = {
  data: {
    redirectUrl:
      'https://www.homecenter.com.co/homecenter-co/category/cat290012/taladros-y-accesorios/?sTerm=taladro&sScenario=BRD_taladro',
  },
};

afterEach(() => vi.unstubAllGlobals());

describe('Homecenter', () => {
  it('parsea precios INTERNET, NORMAL y CMR, genera URLs y filtra sin precio o agotados', () => {
    const offers = parseHomecenter(SEARCH_FIXTURE, STORE, 8);
    expect(offers).toHaveLength(3);

    const [dewalt, bauker, silla] = offers;

    expect(dewalt).toEqual({
      store_id: 'homecenter',
      store_name: 'Homecenter',
      name: 'Kit Taladro Percutor 1/2 pulgada 20V Max Brushless con 1 Batería 2ah + Cargador + Bolso Dewalt',
      brand: 'Dewalt',
      price: 434900,
      list_price: 699900,
      url: 'https://www.homecenter.com.co/homecenter-co/product/554217/kit-taladro-percutor-1-2-pulgada-20v-max-brushless-con-1-bateria-2ah-cargador-bolso-dewalt/554217/',
      image: 'https://media.falabella.com/sodimacCO/554217/public',
      ean: null,
      categories: [],
      payment_label: null,
      payment_price: null,
      savings: 265000,
    });

    // Con CMR + NORMAL, el precio público es NORMAL y CMR queda como payment_price; imagen usa fallback scene7.
    expect(bauker).toMatchObject({
      name: 'Kit Taladro Percutor Inalámbrico 3/8 Pulgadas 12v Con 44 Accesorios Bauker',
      brand: 'Bauker',
      price: 269900,
      list_price: null,
      payment_label: 'Tarjeta CMR',
      payment_price: 259900,
      savings: null,
      image: 'https://homecenterco.scene7.com/is/image//SodimacCO/707195',
      ean: null,
    });

    // Slug conserva decimales sin guion (73x121,5x69 -> 73x1215x69), igual que Homecenter.
    expect(silla).toMatchObject({
      price: 599900,
      list_price: null,
      payment_label: null,
      payment_price: null,
      url: 'https://www.homecenter.com.co/homecenter-co/product/906129/silla-de-escritorio-arnold-ergonomica-ejecutiva-giratoria-73x1215x69-cm-cafe-con-base-cromada-just-home-collection/906129/',
    });
  });

  it('respeta el parámetro limit', () => {
    const offers = parseHomecenter(SEARCH_FIXTURE, STORE, 2);
    expect(offers).toHaveLength(2);
  });

  it('resuelve redirecciones de categoría (ej. taladro -> cat290012)', async () => {
    const requested: string[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        requested.push(url);
        if (url.includes('/category/products')) {
          return new Response(
            JSON.stringify({
              ...SEARCH_FIXTURE,
              categoryData: { name: 'Taladros y Accesorios' },
            })
          );
        }
        return new Response(JSON.stringify(REDIRECT_FIXTURE));
      })
    );

    const offers = await searchHomecenter(STORE, 'taladro', 8);
    expect(requested).toHaveLength(2);
    expect(requested[0]).toBe('https://www.homecenter.com.co/s/search/v1/soco/?q=taladro&priceGroup=10&currentpage=1');
    expect(requested[1]).toBe(
      'https://www.homecenter.com.co/s/search/v1/soco/category/products?categoryId=cat290012&priceGroup=10&currentpage=1'
    );
    expect(offers).toHaveLength(3);
    expect(offers[0].categories).toEqual(['Taladros y Accesorios']);
  });

  it('usa price_groups por ciudad si está configurado y propaga errores HTTP', async () => {
    const requested: string[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        requested.push(url);
        return new Response(JSON.stringify(SEARCH_FIXTURE));
      })
    );

    const regionalStore: HomecenterStoreConfig = {
      ...STORE,
      price_groups: { medellin: '2' },
    };

    await searchHomecenter(regionalStore, 'silla', 4, findCity('medellin'));
    expect(requested[0]).toContain('priceGroup=2');

    vi.stubGlobal('fetch', vi.fn(async () => new Response('Forbidden', { status: 403 })));
    await expect(searchHomecenter(STORE, 'silla')).rejects.toThrow('HTTP 403');
  });
});
