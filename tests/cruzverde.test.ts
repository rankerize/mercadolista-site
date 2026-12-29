import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  type CruzverdeStoreConfig,
  parseCruzverde,
  resetCruzverdeSession,
  searchCruzverde,
} from '../src/lib/providers/cruzverde';
import { findCity } from '../src/lib/cities';

const STORE: CruzverdeStoreConfig = {
  id: 'cruzverde',
  name: 'Cruz Verde',
  kind: 'drogueria',
  site: 'https://www.cruzverde.com.co',
  api_root: 'https://api.cruzverde.com.co',
};

// Fixture basada en respuestas reales de https://api.cruzverde.com.co/product-service/products/search
// (zona Bogotá COCV_zona64, consultas "shampoo" y "dolex").
const REAL_SEARCH_FIXTURE = {
  v: '20.10',
  type: 'product_search_result',
  count: 6,
  total: 6,
  hits: [
    {
      type: 'product_search_hit',
      hitType: 'product',
      image: {
        type: 'image',
        alt: 'Medicasp Shampoo con Ketoconazol 2% 100 ml',
        disBaseLink:
          'https://beta1.cruzverde.com.co/dw/image/v2/BDPM_PRD/on/demandware.static/-/Sites-masterCatalog_Colombia/default/dw15a40733/images/large/124838_1_MEDICASP_SHAMPOO_2_SHAMPOO_FCO_X_100ML.jpg',
        link: 'https://beta1.cruzverde.com.co/on/demandware.static/-/Sites-masterCatalog_Colombia/default/dw15a40733/images/large/124838_1_MEDICASP_SHAMPOO_2_SHAMPOO_FCO_X_100ML.jpg',
        title: 'Medicasp Shampoo con Ketoconazol 2% 100 ml',
      },
      productId: 'COCV_124838',
      productName: 'Medicasp Shampoo con Ketoconazol 2% 100 ml',
      stock: 520,
      prices: { 'price-list-col': 37550, 'price-sale-col': 31900 },
      storePickup: true,
      homeDelivery: true,
      brand: 'Genomma',
      pageURL: 'medicasp-shampoo-ketoconazol-2-frasco-x-100-ml',
    },
    {
      type: 'product_search_hit',
      hitType: 'product',
      image: {
        type: 'image',
        alt: 'Dolex Activgel 500Mg Frasco X 24 Cápsulas Blandas',
        disBaseLink:
          'https://beta1.cruzverde.com.co/dw/image/v2/BDPM_PRD/on/demandware.static/-/Sites-masterCatalog_Colombia/default/dw00000001/images/large/388797.jpg',
        link: 'https://beta1.cruzverde.com.co/on/demandware.static/-/Sites-masterCatalog_Colombia/default/dw00000001/images/large/388797.jpg',
      },
      productId: 'COCV_388797',
      productName: 'Dolex Activgel 500Mg Frasco X 24 Cápsulas Blandas',
      stock: 296,
      prices: { 'price-list-col': 43900, 'price-club-col': 41705 },
      storePickup: true,
      homeDelivery: true,
      brand: 'Haleon',
      pageURL: 'dolex-activgel-500mg-frasco-x-24-capsulas-blandas',
    },
    {
      type: 'product_search_hit',
      hitType: 'product',
      image: {
        type: 'image',
        link: 'https://beta1.cruzverde.com.co/on/demandware.static/-/Sites-masterCatalog_Colombia/default/dw00000002/images/large/578273.jpg',
      },
      productId: 'COCV_578273',
      productName: 'Dolex Forte Pag 17 Llev 20 (500+65)Mg Tableta Rec Paquete',
      stock: 277,
      prices: { 'price-list-col': 36200 },
      storePickup: true,
      homeDelivery: true,
      brand: 'Haleon',
      pageURL: '',
    },
    {
      type: 'product_search_hit',
      hitType: 'product',
      productId: 'COCV_000001',
      productName: 'Producto Agotado 100 ml',
      stock: 0,
      prices: { 'price-list-col': 25000 },
      storePickup: true,
      homeDelivery: true,
      brand: 'Marca',
      pageURL: 'producto-agotado',
    },
    {
      type: 'product_search_hit',
      hitType: 'product',
      productId: 'COCV_000002',
      productName: 'Producto Sin Entrega 200 ml',
      stock: 15,
      prices: { 'price-list-col': 25000 },
      storePickup: false,
      homeDelivery: false,
      brand: 'Marca',
      pageURL: 'producto-sin-entrega',
    },
    {
      type: 'product_search_hit',
      hitType: 'product',
      productId: 'COCV_000003',
      productName: 'Producto Sin Precio',
      stock: 10,
      prices: {},
      storePickup: true,
      homeDelivery: true,
      brand: 'Marca',
      pageURL: 'producto-sin-precio',
    },
  ],
};

afterEach(() => {
  vi.unstubAllGlobals();
  resetCruzverdeSession();
});

describe('Cruz Verde Colombia', () => {
  it('parsea precios de lista, oferta, Club Cruz Verde, URLs e imágenes y descarta agotados', () => {
    const offers = parseCruzverde(REAL_SEARCH_FIXTURE, STORE, 8);
    expect(offers).toHaveLength(3);

    const [medicasp, activgel, forte] = offers;
    expect(medicasp).toEqual({
      store_id: 'cruzverde',
      store_name: 'Cruz Verde',
      name: 'Medicasp Shampoo con Ketoconazol 2% 100 ml',
      brand: 'Genomma',
      price: 31900,
      list_price: 37550,
      url: 'https://www.cruzverde.com.co/medicasp-shampoo-ketoconazol-2-frasco-x-100-ml/COCV_124838.html',
      image:
        'https://beta1.cruzverde.com.co/dw/image/v2/BDPM_PRD/on/demandware.static/-/Sites-masterCatalog_Colombia/default/dw15a40733/images/large/124838_1_MEDICASP_SHAMPOO_2_SHAMPOO_FCO_X_100ML.jpg',
      ean: null,
      categories: [],
      payment_label: null,
      payment_price: null,
      savings: 5650,
    });

    expect(activgel).toMatchObject({
      name: 'Dolex Activgel 500Mg Frasco X 24 Cápsulas Blandas',
      price: 43900,
      list_price: null,
      payment_label: 'Club Cruz Verde',
      payment_price: 41705,
      savings: null,
      url: 'https://www.cruzverde.com.co/dolex-activgel-500mg-frasco-x-24-capsulas-blandas/COCV_388797.html',
    });

    expect(forte).toMatchObject({
      price: 36200,
      list_price: null,
      payment_label: null,
      payment_price: null,
      image:
        'https://beta1.cruzverde.com.co/on/demandware.static/-/Sites-masterCatalog_Colombia/default/dw00000002/images/large/578273.jpg',
      url: 'https://www.cruzverde.com.co/dolex-forte-pag-17-llev-20-50065mg-tableta-rec-paquete/COCV_578273.html',
    });
  });

  it('obtiene sesión anónima, consulta el inventario de cada ciudad y reutiliza la cookie', async () => {
    const calls: { url: string; method: string; cookie: string | null }[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        const headers = new Headers(init?.headers);
        calls.push({
          url,
          method: init?.method ?? 'GET',
          cookie: headers.get('Cookie'),
        });
        if (url.endsWith('/customer-service/login')) {
          return new Response(JSON.stringify({ authType: 'guest', customerId: 'guest-1' }), {
            status: 201,
            headers: {
              'Content-Type': 'application/json',
              'Set-Cookie': 'connect.sid=s%3Atest-cookie; Path=/; HttpOnly',
            },
          });
        }
        return new Response(JSON.stringify(REAL_SEARCH_FIXTURE), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      })
    );

    const medellin = await searchCruzverde(STORE, 'shampoo', findCity('medellin'), 2);
    expect(medellin).toHaveLength(2);

    const cali = await searchCruzverde(STORE, 'dolex', findCity('cali'), 8);
    expect(cali).toHaveLength(3);

    // 1 login + 2 búsquedas (la sesión anónima se reutilizó en la segunda consulta).
    expect(calls).toHaveLength(3);
    expect(calls[0]).toMatchObject({
      url: 'https://api.cruzverde.com.co/customer-service/login',
      method: 'POST',
    });
    expect(calls[1].url).toContain('inventoryId=COCV_zona120');
    expect(calls[1].url).toContain('inventoryZone=COCV_zona120');
    expect(calls[1].cookie).toBe('connect.sid=s%3Atest-cookie');
    expect(calls[2].url).toContain('inventoryId=COCV_zona14');
    expect(calls[2].cookie).toBe('connect.sid=s%3Atest-cookie');
  });

  it('renueva la sesión una sola vez si la búsqueda responde 401', async () => {
    let loginCount = 0;
    let searchCount = 0;
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.endsWith('/customer-service/login')) {
          loginCount += 1;
          return new Response(JSON.stringify({ authType: 'guest' }), {
            status: 201,
            headers: {
              'Set-Cookie': `connect.sid=s%3Atoken-${loginCount}; Path=/`,
            },
          });
        }
        searchCount += 1;
        if (searchCount === 1) {
          return new Response(JSON.stringify({ errorCode: 'INVALID_SESSION' }), { status: 401 });
        }
        return new Response(JSON.stringify(REAL_SEARCH_FIXTURE), { status: 200 });
      })
    );

    const offers = await searchCruzverde(STORE, 'shampoo', findCity('bogota'), 5);
    expect(offers).toHaveLength(3);
    expect(loginCount).toBe(2);
    expect(searchCount).toBe(2);
  });
});
