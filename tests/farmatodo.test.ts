import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  FARMATODO_CITIES,
  parseFarmatodo,
  searchFarmatodo,
  type FarmatodoStoreConfig,
} from '../src/lib/providers/farmatodo';
import { CITIES, findCity } from '../src/lib/cities';

const STORE: FarmatodoStoreConfig = {
  id: 'farmatodo',
  name: 'Farmatodo',
  kind: 'drogueria',
  site: 'https://www.farmatodo.com.co',
  app_id: 'VCOJEYD2PO',
  api_key: 'eb9544fe7bfe7ec4c1aa5e5bf7740feb',
  index: 'products-colombia',
};

// Respuesta real de Algolia (`products-colombia`) recortada a los campos que lee el conector,
// más casos borde (oferta vigente, precio por ciudad, sin URL, agotado, muestra y sin precio).
const FIXTURE_PAYLOAD = {
  hits: [
    {
      id: '257600298',
      objectID: '257600298',
      mediaDescription: "Shampoo Elvive L'Oreal Paris Collagen Lifter Cabello Suave Y Con Volumen Botella x 370 ml",
      largeDescription: ' ',
      brand: '2008M-0008623',
      marca: 'Elvive',
      barcode: '7509552992090',
      barcodeList: [257600298, '257600298', '7509552992090'],
      fullPrice: 28000,
      fullPriceByCity: [
        { cityCode: 'BOG', fullPrice: 28000 },
        { cityCode: 'MED', fullPrice: 28000 },
        { cityCode: 'IBA', fullPrice: 28000 },
      ],
      offerPrice: 0,
      offerPriceByCity: [],
      outofstore: false,
      stores_with_stock: [6, 23, 14, 50, 51],
      rms_class: 'CHAMPU COSMETICOS',
      url: '257600298-shampoo-elvive-collagen-lifter-engrosador-botella-x-370-ml',
      urlCanonical: '',
      mediaImageUrl: 'https://product-images.farmatodo.com/pfCDH3PXiIomDpEW_QVeq92b5phmdviBcCrZPFVs_BnxXQrFECEhdRVgIhBhsIu9jxyx89B_pAEPv62yR5yyS9f308bzeJ1sVbMseZ5NgMK4FREl',
      listUrlImages: [],
      departments: ['Cuidado personal'],
      categorie: 'Cuidado del cabello',
      subCategory: 'Shampoo ',
    },
    {
      id: '241700227',
      objectID: '241700227',
      mediaDescription: 'Pañales Huggies Soft Comfort Pants Etapa 5/XXG Paquete x 24 und',
      largeDescription: ' ',
      marca: 'Huggies',
      barcode: '7702425550919',
      barcodeList: [241700227, '7702425550919'],
      fullPrice: 38500,
      fullPriceByCity: [{ cityCode: 'BOG', fullPrice: 38500 }],
      offerPrice: 30800,
      offerPriceByCity: [],
      primePrice: 26950,
      outofstore: false,
      stores_with_stock: [26, 43],
      rms_class: 'PD REGULARES',
      url: '241700227-panales-pants-huggies-active-sec-etapa-5-xxg-x-24-und',
      urlCanonical: null,
      mediaImageUrl: 'https://product-images.farmatodo.com/MdttZT5r3Ckm6vCUIZgRVKq8V4FtTM3wgX36GuV8_01oOWkEt-MfHXq_4HIcH31IPuh4XYVK8hopRFNplmiFhEEwAoIRI7HjuJboaSHUQIdKemQ',
      listUrlImages: [],
      departments: ['Cuidado del bebé'],
      categorie: 'Pañales y toallitas',
      subCategory: 'Etapa 5',
    },
    {
      id: '1048535',
      objectID: '1048535',
      mediaDescription: 'Dolex Activgel Acetaminofen 500 mg Gsk Caja x 24 Cápsulas',
      largeDescription: 'ES UN MEDICAMENTO.',
      marca: 'Dolex',
      barcode: '',
      barcodeList: [1048535, '1048535', '7703363006100'],
      fullPrice: 39450,
      fullPriceByCity: [
        { cityCode: 'BOG', fullPrice: 39450 },
        { cityCode: 'IBA', fullPrice: 41550 },
      ],
      offerPrice: 0,
      offerPriceByCity: [],
      outofstore: false,
      stores_with_stock: [23, 6, 14],
      rms_class: 'ANALGESICOS/ANTIPIRETICOS OTC',
      url: '',
      urlCanonical: null,
      mediaImageUrl: '',
      listUrlImages: ['https://product-images.farmatodo.com/dolex-fallback.jpg'],
      departments: ['Salud y medicamentos'],
      categorie: 'Alivio del dolor',
      subCategory: 'Dolor general',
    },
    // Casos que deben filtrarse:
    {
      id: '9001',
      mediaDescription: 'Producto Agotado Flag',
      marca: 'X',
      fullPrice: 12000,
      outofstore: true,
      stores_with_stock: [26],
      url: '9001-agotado',
    },
    {
      id: '9002',
      mediaDescription: 'Producto Sin Tiendas En Stock',
      marca: 'X',
      fullPrice: 12000,
      outofstore: false,
      stores_with_stock: [],
      url: '9002-sin-stock',
    },
    {
      id: '9003',
      mediaDescription: 'Producto Sin Precio',
      marca: 'X',
      fullPrice: 0,
      offerPrice: 0,
      outofstore: false,
      stores_with_stock: [26],
      url: '9003-sin-precio',
    },
    {
      id: '9004',
      mediaDescription: 'Muestra Gratis',
      marca: 'X',
      fullPrice: 100,
      outofstore: false,
      stores_with_stock: [26],
      rms_class: 'SAMPLING',
      url: '9004-muestra',
    },
  ],
};

afterEach(() => vi.unstubAllGlobals());

describe('Farmatodo Colombia', () => {
  it('parsea precios, ofertas, marca, EAN, categorías y filtra agotados o sin precio', () => {
    const offers = parseFarmatodo(FIXTURE_PAYLOAD, STORE, 'BOG', 10);
    expect(offers).toHaveLength(3);

    const [shampoo, panales, dolex] = offers;

    expect(shampoo).toEqual({
      store_id: 'farmatodo',
      store_name: 'Farmatodo',
      name: "Shampoo Elvive L'Oreal Paris Collagen Lifter Cabello Suave Y Con Volumen Botella x 370 ml",
      brand: 'Elvive',
      price: 28000,
      list_price: null,
      url: 'https://www.farmatodo.com.co/producto/257600298-shampoo-elvive-collagen-lifter-engrosador-botella-x-370-ml',
      image: 'https://product-images.farmatodo.com/pfCDH3PXiIomDpEW_QVeq92b5phmdviBcCrZPFVs_BnxXQrFECEhdRVgIhBhsIu9jxyx89B_pAEPv62yR5yyS9f308bzeJ1sVbMseZ5NgMK4FREl',
      ean: '7509552992090',
      categories: ['Cuidado personal', 'Cuidado del cabello', 'Shampoo'],
      payment_label: null,
      payment_price: null,
      savings: null,
    });

    // Oferta activa: usa offerPrice como precio y fullPrice como precio de lista (no primePrice).
    expect(panales).toMatchObject({
      brand: 'Huggies',
      price: 30800,
      list_price: 38500,
      savings: 7700,
      ean: '7702425550919',
      payment_label: null,
      payment_price: null,
    });

    // Respaldo de URL por ID, EAN desde barcodeList (ignorando id interno) e imagen desde listUrlImages.
    expect(dolex).toMatchObject({
      price: 39450,
      ean: '7703363006100',
      url: 'https://www.farmatodo.com.co/producto/1048535',
      image: 'https://product-images.farmatodo.com/dolex-fallback.jpg',
    });
  });

  it('aplica el precio específico de la ciudad cuando difiere en fullPriceByCity', () => {
    const bogota = parseFarmatodo(FIXTURE_PAYLOAD, STORE, 'BOG', 10);
    const ibague = parseFarmatodo(FIXTURE_PAYLOAD, STORE, 'IBA', 10);

    expect(bogota[2].price).toBe(39450);
    expect(ibague[2].price).toBe(41550);
  });

  it('cubre todas las ciudades configuradas en cities.ts', () => {
    for (const city of CITIES) {
      expect(FARMATODO_CITIES[city.id]).toBeTruthy();
    }
  });

  it('consulta Algolia con cabeceras públicas, filtro de stock y ciudad seleccionada', async () => {
    const calls: { url: string; init?: RequestInit }[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        calls.push({ url, init });
        return new Response(JSON.stringify(FIXTURE_PAYLOAD), { status: 200 });
      })
    );

    const offers = await searchFarmatodo(STORE, 'dolex', findCity('ibague'), 8);
    expect(calls).toHaveLength(1);
    expect(calls[0].url).toBe('https://vcojeyd2po-dsn.algolia.net/1/indexes/products-colombia/query');
    expect((calls[0].init?.headers as Record<string, string>)['X-Algolia-Application-Id']).toBe('VCOJEYD2PO');
    expect((calls[0].init?.headers as Record<string, string>)['X-Algolia-API-Key']).toBe(STORE.api_key);

    const body = JSON.parse(String(calls[0].init?.body));
    expect(body.query).toBe('dolex');
    expect(body.filters).toContain('outofstore:false');
    expect(offers[2].price).toBe(41550);
  });

  it('lanza error si Algolia responde un código HTTP de error', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('error', { status: 503 })));
    await expect(searchFarmatodo(STORE, 'shampoo', findCity('bogota'))).rejects.toThrow('HTTP 503');
  });
});
