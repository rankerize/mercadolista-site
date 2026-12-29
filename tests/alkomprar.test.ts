import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  parseAlgolia,
  parseAlgoliaConfig,
  searchAlgolia,
  type AlgoliaStoreConfig,
} from '../src/lib/providers/algolia';

// Configuración propuesta para STORES en src/lib/providers/index.ts.
const ALKOMPRAR: AlgoliaStoreConfig = {
  id: 'alkomprar',
  name: 'Alkomprar',
  kind: 'tecnologia',
  site: 'https://www.alkomprar.com',
  home_url: 'https://www.alkomprar.com/',
};

// Fragmento representativo de la portada de www.alkomprar.com con los campos que lee parseAlgoliaConfig.
const FAKE_API_KEY = 'A'.repeat(64) + '==';
const PORTADA_HTML = `
  <script>
    window.algoliaConfig = {
      applicationId: "QX5IPS1B1Q",
      apiKey: "${FAKE_API_KEY}",
      indexName: "alkomprarIndexAlgoliaPRD"
    };
  </script>
`;

// Fixture tomado de respuestas reales del índice alkomprarIndexAlgoliaPRD (grupo Corbeta).
const RESPUESTA_REAL = {
  hits: [
    {
      objectID: '8806095872247',
      code_string: '8806095872247',
      name_text_es:
        'Celular SAMSUNG Galaxy S25 Ultra - 256GB - 5G - Negro Titanio - RAM 12GB - Batería 5000mAh - Cámara 200Mpx',
      brand_string_mv: ['SAMSUNG'],
      lowestprice_double: 4109990,
      discountprice_double: 4109990,
      pricevalue_cop_double: 6999990,
      url_es_string: '/celular-samsung-galaxy-s25-ultra-256gb-5g-negro-titanio/p/8806095872247',
      'img-310wx310h_string':
        'https://cdn.dam.alkomprar.com/products/8806095872247/8806095872247-001.webp/celular-samsung-galaxy-s25-ultra-256gb-5g-negro-titanio-ram-12gb-bateria-5000mah-camara-200mpx?w=310',
      instockflag_boolean: true,
      stocklevelstatus_string: 'inStock',
      categoryname_text_es_mv: ['Celulares', 'Smartphones', 'Celulares Samsung'],
      paymentpromotion_text_mv: [''],
    },
    {
      objectID: '7704353487275',
      code_string: '7704353487275',
      name_text_es: 'Lavadora HACEB Carga Superior 12.5 Kilos Digital LAVCS12.5KG Gris',
      brand_string_mv: ['HACEB'],
      lowestprice_double: 1219900,
      discountprice_double: 1219900,
      pricevalue_cop_double: 1529900,
      url_es_string: '/lavadora-haceb-carga-superior-125-kilos-digital-lavcs125kg/p/7704353487275',
      'img-310wx310h_string':
        'https://cdn.dam.alkomprar.com/products/7704353487275/7704353487275-001.webp/lavadora-haceb-carga-superior-125-kilos-digital-lavcs125kg-gris?w=310',
      instockflag_boolean: true,
      stocklevelstatus_string: 'inStock',
      categoryname_text_es_mv: ['Electrodomésticos', 'Lavado', 'Lavadoras'],
      paymentpromotion_text_mv: [''],
    },
    {
      objectID: '826581474418',
      code_string: '826581474418',
      name_text_es:
        'Computador Portátil HP 15" Pulgadas fd1151la Táctil - Intel Core 5 - RAM 8GB - Disco SSD 512GB - Plateado',
      brand_string_mv: ['HP'],
      lowestprice_double: 2199070,
      discountprice_double: 2199070,
      pricevalue_cop_double: 2199070,
      url_es_string: '/computador-portatil-hp-15-pulgadas-fd1151la-tactil-intel/p/826581474418',
      'img-310wx310h_string':
        'https://cdn.dam.alkomprar.com/products/826581474418/826581474418-001.webp/computador-portatil-hp-15-pulgadas-fd1151la-tactil-intel-core-5-ram-8gb-disco-ssd-512gb-plateado?w=310',
      instockflag_boolean: true,
      stocklevelstatus_string: 'inStock',
      categoryname_text_es_mv: ['Computadores y Tablet', 'Computadores Portátiles'],
      paymentpromotion_text_mv: ['TARJETA_ALKOSTO:$2.099.000:promo'],
    },
    {
      objectID: '8806096940624',
      code_string: '8806096940624',
      name_text_es: 'TV LG 58" Agotado',
      brand_string_mv: ['LG'],
      lowestprice_double: 1949900,
      pricevalue_cop_double: 4099800,
      url_es_string: '/tv-lg-58-agotado/p/8806096940624',
      instockflag_boolean: false,
      stocklevelstatus_string: 'outOfStock',
      categoryname_text_es_mv: ['TV'],
      paymentpromotion_text_mv: [''],
    },
  ],
};

afterEach(() => vi.unstubAllGlobals());

describe('Alkomprar (conector Algolia compartido)', () => {
  it('extrae appId, apiKey e índice PRD desde la portada de Alkomprar', () => {
    expect(parseAlgoliaConfig(PORTADA_HTML)).toEqual([
      'QX5IPS1B1Q',
      FAKE_API_KEY,
      'alkomprarIndexAlgoliaPRD',
    ]);
  });

  it('parsea precios, ahorros, EAN, URLs absolutas y descarta agotados', () => {
    const offers = parseAlgolia(RESPUESTA_REAL, ALKOMPRAR, 8);
    expect(offers).toHaveLength(3);

    expect(offers[0]).toEqual({
      store_id: 'alkomprar',
      store_name: 'Alkomprar',
      name: 'Celular SAMSUNG Galaxy S25 Ultra - 256GB - 5G - Negro Titanio - RAM 12GB - Batería 5000mAh - Cámara 200Mpx',
      brand: 'SAMSUNG',
      price: 4109990,
      list_price: 6999990,
      url: 'https://www.alkomprar.com/celular-samsung-galaxy-s25-ultra-256gb-5g-negro-titanio/p/8806095872247',
      image:
        'https://cdn.dam.alkomprar.com/products/8806095872247/8806095872247-001.webp/celular-samsung-galaxy-s25-ultra-256gb-5g-negro-titanio-ram-12gb-bateria-5000mah-camara-200mpx?w=310',
      ean: '8806095872247',
      categories: ['Celulares', 'Smartphones', 'Celulares Samsung'],
      payment_label: null,
      payment_price: null,
      savings: 2890000,
    });

    expect(offers[1]).toMatchObject({
      store_id: 'alkomprar',
      brand: 'HACEB',
      price: 1219900,
      list_price: 1529900,
      savings: 310000,
      ean: '7704353487275',
      url: 'https://www.alkomprar.com/lavadora-haceb-carga-superior-125-kilos-digital-lavcs125kg/p/7704353487275',
    });

    // Código UPC de 12 dígitos, sin rebaja de lista, y con promoción de tarjeta.
    expect(offers[2]).toMatchObject({
      brand: 'HP',
      price: 2199070,
      list_price: null,
      savings: null,
      ean: '826581474418',
      payment_label: 'Tarjeta Alkosto',
      payment_price: 2099000,
    });
  });

  it('respeta el límite de ofertas solicitado', () => {
    expect(parseAlgolia(RESPUESTA_REAL, ALKOMPRAR, 2)).toHaveLength(2);
  });

  it('consulta la portada y el índice alkomprarIndexAlgoliaPRD mediante searchAlgolia', async () => {
    const urls: string[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        urls.push(url);
        if (url === ALKOMPRAR.home_url) {
          return new Response(PORTADA_HTML, { status: 200, headers: { 'Content-Type': 'text/html' } });
        }
        return new Response(JSON.stringify(RESPUESTA_REAL), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }),
    );

    const offers = await searchAlgolia(ALKOMPRAR, 'lavadora haceb', 8);
    expect(offers).toHaveLength(3);
    expect(urls).toEqual([
      'https://www.alkomprar.com/',
      'https://qx5ips1b1q-dsn.algolia.net/1/indexes/alkomprarIndexAlgoliaPRD/query',
    ]);
  });
});
