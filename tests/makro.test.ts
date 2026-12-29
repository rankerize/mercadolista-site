import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  nombreMakro,
  parseMakro,
  searchMakro,
  type MakroStoreConfig,
} from '../src/lib/providers/makro';
import { findCity } from '../src/lib/cities';
import { saleMeasure, unitPrice } from '../src/lib/normalize';

const MAKRO: MakroStoreConfig = {
  id: 'makro',
  name: 'Makro',
  kind: 'supermercado',
  site: 'https://tienda.makro.com.co',
  client_id: 'MAKRO',
  stores: {
    bogota: '08ABO',
    medellin: '05SJU',
    cali: '03VLI',
    barranquilla: '04VSA',
    cartagena: '10CAR',
    pereira: '07DQU',
    cucuta: '15CUC',
    ibague: '09IBA',
    'santa-marta': '14STA',
    villavicencio: '12VVC',
  },
};

// Fixture basada en respuestas reales de https://nextgentheadless.instaleap.io/api/v3 (tienda 08ABO, Bogotá Av. Boyacá).
const FIXTURE_RESPONSE = {
  data: {
    searchProducts: {
      products: [
        {
          sku: '366730',
          name: 'ARROZ ROA FORTIPLUS 5000G',
          price: 20090,
          brand: 'ROA',
          ean: ['7702552000516'],
          slug: 'arroz-roa-fortiplus-5000g-366730',
          isAvailable: true,
          isActive: true,
          stock: 132,
          photosUrl: ['https://makro.com.co/imagesProducts/medias/366730_1_313.webp'],
          unit: 'UN',
          subUnit: 'G',
          subQty: 5000,
          promotion: null,
          categories: [
            { name: 'Despensa' },
            { name: 'Arroz' },
            { name: 'Mercado y Alimentos' },
          ],
        },
        {
          sku: '222131',
          name: 'ARROZ ROA FORTIPLUS 500GX25U',
          price: 47900,
          brand: 'ROA',
          ean: ['7702552000103'],
          slug: 'arroz-roa-fortiplus-500gx25u-222131',
          isAvailable: true,
          isActive: true,
          stock: 3880,
          photosUrl: ['https://makro.com.co/imagesProducts/medias/222131_500x500_ON_57.webp'],
          unit: 'PC',
          subUnit: 'G',
          subQty: 12500,
          promotion: null,
          categories: [
            { name: 'Despensa' },
            { name: 'Arroz' },
            { name: 'Despensa' },
          ],
        },
        {
          // Promoción mayorista desde 3 unidades: no debe rebajar el precio por 1 unidad.
          sku: '47484',
          name: 'LECHE CONDENSADA ARO PET 5000G',
          price: 88900,
          brand: 'ARO',
          ean: ['7706371066258'],
          slug: 'leche-condensada-aro-pet-5000g-47484',
          isAvailable: true,
          isActive: true,
          stock: 111,
          photosUrl: ['https://makro.com.co/imagesProducts/medias/47484_1_318.webp'],
          unit: 'UN',
          subUnit: 'G',
          subQty: 5000,
          promotion: {
            type: 'specialPrice',
            isActive: true,
            description: '',
            conditions: [{ quantity: 3, price: 80010 }],
          },
          categories: [
            { name: 'Lácteos, Huevos y Refrigerados' },
            { name: 'Lácteos, Huevos y Refrigerados' },
          ],
        },
        {
          // Promoción válida desde 1 unidad: sí aplica como rebaja real.
          sku: '136223',
          name: 'LECHE EN POLVO ENTERA COLANTA 380G',
          price: 15700,
          brand: 'COLANTA',
          ean: ['7702129005319'],
          slug: 'leche-en-polvo-entera-colanta-380g-136223',
          isAvailable: true,
          isActive: true,
          stock: 155,
          photosUrl: ['https://makro.com.co/imagesProducts/medias/136223_500x500_ON.webp'],
          unit: 'UN',
          subUnit: 'G',
          subQty: 380,
          promotion: {
            type: 'specialPrice',
            isActive: true,
            description: 'Oferta especial',
            conditions: [{ quantity: 1, price: 14200 }],
          },
          categories: [{ name: 'Leches' }],
        },
        {
          sku: '999001',
          name: 'PRODUCTO AGOTADO 500G',
          price: 5000,
          brand: 'TEST',
          ean: ['7700000000001'],
          slug: 'producto-agotado-500g-999001',
          isAvailable: false,
          isActive: true,
          stock: 0,
          photosUrl: [],
          promotion: null,
          categories: [],
        },
        {
          sku: '999002',
          name: 'PRODUCTO INACTIVO 500G',
          price: 5000,
          brand: 'TEST',
          ean: ['7700000000002'],
          slug: 'producto-inactivo-500g-999002',
          isAvailable: true,
          isActive: false,
          stock: 10,
          photosUrl: [],
          promotion: null,
          categories: [],
        },
      ],
    },
  },
};

afterEach(() => vi.unstubAllGlobals());

describe('Makro Colombia', () => {
  it('extrae precios, EAN-13, rebajas unitarias, deduplica categorías y descarta agotados', () => {
    const offers = parseMakro(FIXTURE_RESPONSE, MAKRO, 8);
    expect(offers).toHaveLength(4);

    const [arroz5k, arrozPaca, condensada, lechePolvo] = offers;

    expect(arroz5k).toEqual({
      store_id: 'makro',
      store_name: 'Makro',
      name: 'ARROZ ROA FORTIPLUS 5000G',
      brand: 'ROA',
      price: 20090,
      list_price: null,
      url: 'https://tienda.makro.com.co/p/arroz-roa-fortiplus-5000g-366730',
      image: 'https://makro.com.co/imagesProducts/medias/366730_1_313.webp',
      ean: '7702552000516',
      categories: ['Despensa', 'Arroz', 'Mercado y Alimentos'],
      payment_label: null,
      payment_price: null,
      savings: null,
    });

    expect(arrozPaca).toMatchObject({
      name: 'ARROZ ROA FORTIPLUS 25x500 G',
      price: 47900,
      ean: '7702552000103',
      categories: ['Despensa', 'Arroz'],
    });

    // Promoción por 3+ unidades mantiene el precio de 1 unidad.
    expect(condensada).toMatchObject({
      price: 88900,
      list_price: null,
      savings: null,
      categories: ['Lácteos, Huevos y Refrigerados'],
    });

    // Promoción por 1 unidad refleja rebaja y precio anterior.
    expect(lechePolvo).toMatchObject({
      price: 14200,
      list_price: 15700,
      savings: 1500,
      ean: '7702129005319',
    });
  });

  it('normaliza empaques mayoristas y conteos para saleMeasure y unitPrice', () => {
    expect(saleMeasure(nombreMakro('ARROZ ROA FORTIPLUS 500GX25U'), 47900)).toMatchObject({
      quantity: 12500,
      basis: 'gramo',
    });
    expect(unitPrice(nombreMakro('ARROZ ROA FORTIPLUS 500GX25U'), 47900)).toEqual({
      amount: 3832,
      per: 'kg',
    });
    expect(saleMeasure(nombreMakro('LECHE ENTERA ALPINA MAXILITRO BOLSA 1.1LX6U'), 26400)).toMatchObject({
      quantity: 6600,
      basis: 'mililitro',
    });
    expect(saleMeasure(nombreMakro('CAFE SOLUBLE LIOFILIZADO JUAN VALDEZ 45GEN30U'), 18900)).toMatchObject({
      quantity: 45,
      basis: 'gramo',
    });
    expect(saleMeasure(nombreMakro('HUEVOS KIKES TIPOAA 30U'), 17900)).toMatchObject({
      quantity: 30,
      basis: 'unidad',
    });
  });

  it('envía la tienda correspondiente por ciudad y omite ciudades sin cobertura', async () => {
    const calls: Array<{ url: string; body: any }> = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        calls.push({ url, body: JSON.parse(String(init?.body || '{}')) });
        return new Response(JSON.stringify(FIXTURE_RESPONSE), { status: 200 });
      })
    );

    const sinCobertura = await searchMakro(MAKRO, 'arroz', findCity('manizales'), 8);
    expect(sinCobertura).toEqual([]);
    expect(calls).toHaveLength(0);

    const enBarranquilla = await searchMakro(MAKRO, 'arroz', findCity('barranquilla'), 2);
    expect(enBarranquilla).toHaveLength(2);
    expect(calls[0].url).toBe('https://nextgentheadless.instaleap.io/api/v3');
    expect(calls[0].body.variables.searchProductsInput).toMatchObject({
      clientId: 'MAKRO',
      storeReference: '04VSA',
      search: [{ query: 'arroz' }],
      currentPage: 1,
    });
  });

  it('propaga errores HTTP y errores GraphQL cuando no hay datos', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('Service Unavailable', { status: 503 }))
    );
    await expect(searchMakro(MAKRO, 'arroz', findCity('bogota'), 4)).rejects.toThrow('HTTP 503');

    vi.stubGlobal(
      'fetch',
      vi.fn(
        async () =>
          new Response(JSON.stringify({ errors: [{ message: 'Invalid storeReference' }], data: null }), {
            status: 200,
          })
      )
    );
    await expect(searchMakro(MAKRO, 'arroz', findCity('bogota'), 4)).rejects.toThrow('Invalid storeReference');
  });
});
