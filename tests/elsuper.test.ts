import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  ELSUPER_STORE,
  clearElSuperConfigCache,
  nombreElSuper,
  parseElSuper,
  parseTypesenseConfig,
  searchElSuper,
} from '../src/lib/providers/elsuper';
import { saleMeasure, unitPrice } from '../src/lib/normalize';

const TYPESENSE_CFG_RESPONSE = {
  server: {
    apiKey: 'public-search-only-key-example',
    nodes: [{ host: '3vcai9r24lj0zq87p-1.a1.typesense.net', port: '443', protocol: 'https' }],
  },
};

// Fixture tomado de respuestas reales de la colección Typesense `elsuper` (elsuper.com.co).
const RESPUESTA_REAL = {
  found: 40,
  hits: [
    {
      document: {
        id: '192235',
        title: 'Arroz Diana Premium 2500g',
        short_title: 'Arroz Diana Premium 2500g',
        brand: 'OTRAS MARCAS',
        category: 'Arroz y Granos',
        dimensions: '2500gr',
        freeze_price: '$15.700',
        freeze_ofert: '',
        hidden_price: false,
        ofert: 0,
        sku: '7702511000748',
        slug: 'arroz-diana-premium-2500g',
        stock: 56,
        image: 'https://caxtor.co/rails/active_storage/representations/redirect/arroz-diana.webp',
        thumb: 'https://caxtor.co/rails/active_storage/representations/redirect/arroz-diana-thumb.webp',
      },
    },
    {
      document: {
        id: '192241',
        title: 'Arroz Flor Huila 1000g',
        short_title: 'Arroz Flor Huila 1000g',
        brand: 'FLORHUILA',
        category: 'Arroz y Granos',
        dimensions: 'x 1000gr',
        freeze_price: '$4.300',
        freeze_ofert: '',
        hidden_price: false,
        ofert: 0,
        sku: '7702231000028',
        slug: 'arroz-flor-huila-1000g',
        stock: 27,
        image: '',
        thumb: '',
      },
    },
    {
      document: {
        id: '201110',
        title: 'Whisky Old Parr 12 Años 750ml',
        short_title: 'Whisky Old Parr 12 Años 750ml',
        brand: 'OTRAS MARCAS',
        category: 'Licores',
        dimensions: '750ml',
        freeze_price: '$134.500',
        freeze_ofert: '$158.236',
        hidden_price: false,
        ofert: 15,
        sku: '5000281003160',
        slug: 'whisky-old-parr-12-anos-750ml',
        stock: 9,
        image: 'https://caxtor.co/rails/active_storage/representations/redirect/old-parr.webp',
        thumb: '',
      },
    },
    {
      document: {
        id: '196501',
        title: 'Leche Alqueria Deslactosada Sixpack 1300ml',
        short_title: 'Leche Alqueria Deslactosada Sixpack 1300ml',
        brand: 'ALQUERIA',
        category: 'Leches',
        dimensions: 'Sixpack x 1300ml',
        freeze_price: '$39.500',
        freeze_ofert: '',
        hidden_price: false,
        ofert: 0,
        sku: '7702177009659',
        slug: 'leche-alqueria-deslactosada-sixpack-1300ml',
        stock: 217,
        image: '',
        thumb: 'https://caxtor.co/rails/active_storage/representations/redirect/leche-thumb.webp',
      },
    },
    {
      document: {
        id: '196561',
        title: 'Leche Entera X 1.000cc',
        brand: 'OTRAS MARCAS',
        category: 'Leches',
        dimensions: '',
        freeze_price: '$1.650',
        freeze_ofert: '',
        hidden_price: false,
        sku: '32582',
        slug: 'leche-entera-x-1-000cc',
        stock: 0,
        image: '',
      },
    },
    {
      document: {
        id: '196562',
        title: 'Producto precio oculto',
        brand: 'ALPINA',
        category: 'Leches',
        freeze_price: '$5.000',
        freeze_ofert: '',
        hidden_price: true,
        sku: '7702001029716',
        slug: 'producto-oculto',
        stock: 10,
        image: '',
      },
    },
  ],
};

afterEach(() => {
  vi.unstubAllGlobals();
  clearElSuperConfigCache();
});

describe('El Súper (Parze + Typesense)', () => {
  it('interpreta la configuración pública de Typesense', () => {
    expect(parseTypesenseConfig(TYPESENSE_CFG_RESPONSE)).toEqual({
      apiKey: 'public-search-only-key-example',
      baseUrl: 'https://3vcai9r24lj0zq87p-1.a1.typesense.net',
    });
  });

  it('parsea precios, rebajas, EAN, marcas y descarta agotados y precios ocultos', () => {
    const offers = parseElSuper(RESPUESTA_REAL, ELSUPER_STORE, 8);
    expect(offers).toHaveLength(4);

    // «OTRAS MARCAS» se normaliza a null.
    expect(offers[0]).toEqual({
      store_id: 'elsuper',
      store_name: 'El Súper',
      name: 'Arroz Diana Premium 2500g',
      brand: null,
      price: 15700,
      list_price: null,
      url: 'https://elsuper.com.co/es/productos/arroz-diana-premium-2500g',
      image: 'https://caxtor.co/rails/active_storage/representations/redirect/arroz-diana.webp',
      ean: '7702511000748',
      categories: ['Arroz y Granos'],
      payment_label: null,
      payment_price: null,
      savings: null,
    });

    expect(offers[1]).toMatchObject({
      brand: 'FLORHUILA',
      price: 4300,
      image: null,
      ean: '7702231000028',
    });

    // Con descuento (`freeze_ofert` es el precio anterior).
    expect(offers[2]).toMatchObject({
      price: 134500,
      list_price: 158236,
      savings: 23736,
      ean: '5000281003160',
    });

    // Sixpack normalizado y respaldo a `thumb` cuando `image` viene vacío.
    expect(offers[3]).toMatchObject({
      name: 'Leche Alqueria Deslactosada 6x1300ml',
      brand: 'ALQUERIA',
      price: 39500,
      image: 'https://caxtor.co/rails/active_storage/representations/redirect/leche-thumb.webp',
      ean: '7702177009659',
    });
  });

  it('normaliza multipacks y unidades para calcular bien precio por kg/L', () => {
    expect(saleMeasure(nombreElSuper('Leche Alqueria Deslactosada Sixpack 1300ml'), 39500)).toMatchObject({
      quantity: 7800,
      basis: 'mililitro',
    });
    expect(saleMeasure(nombreElSuper('Leche Colanta Deslactosada Sixpack 6*1000ml'), 34950)).toMatchObject({
      quantity: 6000,
      basis: 'mililitro',
    });
    expect(saleMeasure(nombreElSuper('Leche Colanta Entera Sixpack X 1.000ml'), 34950)).toMatchObject({
      quantity: 6000,
      basis: 'mililitro',
    });
    expect(saleMeasure(nombreElSuper('Leche Entera X 1.000cc'), 3500)).toMatchObject({
      quantity: 1000,
      basis: 'mililitro',
    });
    expect(unitPrice(nombreElSuper('Arroz Flor Huila', 'x 1000gr'), 4300)).toEqual({
      amount: 4300,
      per: 'kg',
    });
  });

  it('obtiene configuración vía CSRF + typesense_config, la cachea y consulta Typesense', async () => {
    const urls: string[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        urls.push(url);
        if (url.endsWith('/api/csrf_token')) {
          return new Response(JSON.stringify({ csrf_token: 'tok-123' }), {
            status: 200,
            headers: {
              'Content-Type': 'application/json',
              'Set-Cookie': '_parze_app_session=abc123; path=/; httponly',
            },
          });
        }
        if (url.endsWith('/api/typesense_config')) {
          const headers = init?.headers as Record<string, string>;
          expect(headers['X-CSRF-Token']).toBe('tok-123');
          expect(headers.Cookie).toContain('_parze_app_session=abc123');
          return new Response(JSON.stringify(TYPESENSE_CFG_RESPONSE), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          });
        }
        const headers = init?.headers as Record<string, string>;
        expect(headers['X-TYPESENSE-API-KEY']).toBe('public-search-only-key-example');
        return new Response(JSON.stringify(RESPUESTA_REAL), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }),
    );

    const first = await searchElSuper(ELSUPER_STORE, 'arroz', 3);
    expect(first).toHaveLength(3);
    const second = await searchElSuper(ELSUPER_STORE, 'leche', 4);
    expect(second).toHaveLength(4);

    // La segunda búsqueda reutiliza la configuración cacheada.
    expect(urls).toHaveLength(4);
    expect(urls[0]).toBe('https://elsuper.com.co/api/csrf_token');
    expect(urls[1]).toBe('https://elsuper.com.co/api/typesense_config');
    expect(urls[2]).toContain('/collections/elsuper/documents/search?');
    expect(urls[2]).toContain('q=arroz');
    expect(urls[3]).toContain('q=leche');
  });
});
