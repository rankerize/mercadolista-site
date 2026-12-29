import type { City, Offer, StoreOutcome } from '../types';
import { type VtexStoreConfig, searchVtex } from './vtex';
import { type AlgoliaStoreConfig, searchAlgolia } from './algolia';
import { type FalabellaStoreConfig, searchFalabella } from './falabella';
import { type PricesmartStoreConfig, searchPricesmart } from './pricesmart';
import { type HomecenterStoreConfig, searchHomecenter } from './homecenter';
import { type FarmatodoStoreConfig, searchFarmatodo } from './farmatodo';
import { type CruzverdeStoreConfig, searchCruzverde } from './cruzverde';
import { type MakroStoreConfig, searchMakro } from './makro';
import { type CanaveralStoreConfig, searchCanaveral } from './canaveral';
import { type MercamioStoreConfig, searchMercamio } from './mercamio';
import { type LaVaquitaStoreConfig, searchLaVaquita } from './lavaquita';
import { type ElSuperStoreConfig, searchElSuper } from './elsuper';
import { alternatesFor } from '../categorySynonyms';

export type StoreDef = {
  /** Ids de `cities.ts` donde se consulta. Sin lista, la tienda es nacional. */
  cities?: readonly string[];
} & (
  | ({ type: 'vtex' } & VtexStoreConfig)
  | ({ type: 'algolia' } & AlgoliaStoreConfig)
  | ({ type: 'falabella' } & FalabellaStoreConfig)
  | ({ type: 'pricesmart' } & PricesmartStoreConfig)
  | ({ type: 'homecenter' } & HomecenterStoreConfig)
  | ({ type: 'farmatodo' } & FarmatodoStoreConfig)
  | ({ type: 'cruzverde' } & CruzverdeStoreConfig)
  | ({ type: 'makro' } & MakroStoreConfig)
  | ({ type: 'canaveral' } & CanaveralStoreConfig)
  | ({ type: 'mercamio' } & MercamioStoreConfig)
  | ({ type: 'lavaquita' } & LaVaquitaStoreConfig)
  | ({ type: 'elsuper' } & ElSuperStoreConfig)
);

export const atiende = (store: { cities?: readonly string[] }, cityId: string): boolean =>
  !store.cities || store.cities.includes(cityId);

// Un club por ciudad. En Bogotá, Salitre; en Cali, Cañasgordas; en Medellín, Las Américas.
const CLUBES_PRICESMART = {
  bogota: '6105', medellin: '6106', cali: '6102', barranquilla: '6101', bucaramanga: '6109', pereira: '6104',
};

// Tiendas B2C de Makro verificadas en vivo (sin pasaporte/membresía).
const TIENDAS_MAKRO = {
  bogota: '08ABO', medellin: '05SJU', cali: '03VLI', barranquilla: '04VSA', cartagena: '10CAR',
  pereira: '07DQU', cucuta: '15CUC', ibague: '09IBA', 'santa-marta': '14STA', villavicencio: '12VVC',
};

// Sedes activas de Mercamío verificadas en vivo.
const SEDES_MERCAMIO = {
  cali: '662826745eebe692946dc9a6',
  bogota: '662806b75eebe692946dc9a4',
};

export const STORES: readonly StoreDef[] = [
  { type: 'vtex', id: 'exito', name: 'Éxito', kind: 'supermercado', site: 'https://www.exito.com', api_root: 'https://exitocol.vtexcommercestable.com.br', region_root: 'https://exitocol.vtexcommercestable.com.br' },
  { type: 'vtex', id: 'carulla', name: 'Carulla', kind: 'supermercado', site: 'https://www.carulla.com', api_root: 'https://carulla.vtexcommercestable.com.br', region_root: 'https://carulla.vtexcommercestable.com.br' },
  { type: 'vtex', id: 'jumbo', name: 'Jumbo', kind: 'supermercado', site: 'https://www.jumbocolombia.com', api_root: 'https://www.jumbocolombia.com' },
  { type: 'vtex', id: 'olimpica', name: 'Olímpica', kind: 'supermercado', site: 'https://www.olimpica.com', api_root: 'https://www.olimpica.com' },
  { type: 'vtex', id: 'd1', name: 'D1', kind: 'supermercado', site: 'https://www.d1.com.co', api_root: 'https://www.d1.com.co' },
  { type: 'algolia', id: 'alkosto', name: 'Alkosto', kind: 'tecnologia', site: 'https://www.alkosto.com', home_url: 'https://www.alkosto.com/' },
  { type: 'algolia', id: 'ktronix', name: 'Ktronix', kind: 'tecnologia', site: 'https://www.ktronix.com', home_url: 'https://www.ktronix.com/' },
  { type: 'algolia', id: 'alkomprar', name: 'Alkomprar', kind: 'tecnologia', site: 'https://www.alkomprar.com', home_url: 'https://www.alkomprar.com/' },
  { type: 'falabella', id: 'falabella', name: 'Falabella', kind: 'tecnologia', site: 'https://www.falabella.com.co' },
  { type: 'homecenter', id: 'homecenter', name: 'Homecenter', kind: 'hogar', site: 'https://www.homecenter.com.co' },
  { type: 'vtex', id: 'easy', name: 'Easy', kind: 'hogar', site: 'https://www.easy.com.co', api_root: 'https://www.easy.com.co' },
  { type: 'vtex', id: 'megatiendas', name: 'Megatiendas', kind: 'supermercado', site: 'https://www.megatiendas.co', api_root: 'https://www.megatiendas.co', cities: ['cartagena', 'barranquilla', 'santa-marta'] },
  // Supermercados regionales VTEX
  { type: 'vtex', id: 'euro', name: 'Euro Supermercados', kind: 'supermercado', site: 'https://www.eurosupermercados.com.co', api_root: 'https://www.eurosupermercados.com.co', cities: ['medellin'] },
  { type: 'vtex', id: 'mercacentro', name: 'Mercacentro', kind: 'supermercado', site: 'https://www.mercacentro.com', api_root: 'https://www.mercacentro.com', regional: false, cities: ['ibague', 'bogota'] },
  { type: 'vtex', id: 'mercaldas', name: 'Mercaldas', kind: 'supermercado', site: 'https://www.mercaldas.com', api_root: 'https://www.mercaldas.com', regional: false, cities: ['manizales', 'pereira'] },
  // Droguerías y salud VTEX
  { type: 'vtex', id: 'larebaja', name: 'La Rebaja', kind: 'drogueria', site: 'https://www.larebajavirtual.com', api_root: 'https://www.larebajavirtual.com' },
  { type: 'vtex', id: 'locatel', name: 'Locatel', kind: 'drogueria', site: 'https://www.locatelcolombia.com', api_root: 'https://www.locatelcolombia.com' },
  { type: 'vtex', id: 'colsubsidio', name: 'Droguerías Colsubsidio', kind: 'drogueria', site: 'https://www.drogueriascolsubsidio.com', api_root: 'https://www.drogueriascolsubsidio.com', cities: ['bogota', 'barranquilla', 'bucaramanga', 'cartagena', 'santa-marta', 'villavicencio', 'manizales'] },
  // Hogar, departamentos, tecnología y electrodomésticos VTEX
  { type: 'vtex', id: 'pepeganga', name: 'Pepe Ganga', kind: 'hogar', site: 'https://www.pepeganga.com', api_root: 'https://www.pepeganga.com' },
  { type: 'vtex', id: 'homesentry', name: 'Home Sentry', kind: 'hogar', site: 'https://www.homesentry.co', api_root: 'https://www.homesentry.co', regional: false },
  { type: 'vtex', id: 'panamericana', name: 'Panamericana', kind: 'tecnologia', site: 'https://www.panamericana.com.co', api_root: 'https://www.panamericana.com.co', regional: false },
  { type: 'vtex', id: 'tugo', name: 'Tugó', kind: 'hogar', site: 'https://www.tugo.co', api_root: 'https://www.tugo.co', regional: false },
  { type: 'vtex', id: 'haceb', name: 'Haceb', kind: 'hogar', site: 'https://www.haceb.com', api_root: 'https://www.haceb.com', regional: false },
  // Datos públicos del buscador de la tienda. «(socios)» avisa que se necesita membresía.
  { type: 'pricesmart', id: 'pricesmart', name: 'PriceSmart (socios)', kind: 'supermercado', site: 'https://www.pricesmart.com', account_id: '7024', auth_key: 'ev7libhybjg5h1d1', domain_key: 'pricesmart_bloomreach_io_es', clubs: CLUBES_PRICESMART, cities: Object.keys(CLUBES_PRICESMART) },
  // Supermercados mayoristas y regionales no-VTEX
  { type: 'makro', id: 'makro', name: 'Makro', kind: 'supermercado', site: 'https://tienda.makro.com.co', client_id: 'MAKRO', stores: TIENDAS_MAKRO, cities: Object.keys(TIENDAS_MAKRO) },
  { type: 'canaveral', id: 'canaveral', name: 'Supertiendas Cañaveral', kind: 'supermercado', site: 'https://www.domicilioscanaveral.com', client_id: 'CANAVERAL', store_reference: '020', cities: ['cali'] },
  { type: 'mercamio', id: 'mercamio', name: 'Mercamío', kind: 'supermercado', site: 'https://www.mercamio.com', business_id: 'mercamio', offices: SEDES_MERCAMIO, cities: Object.keys(SEDES_MERCAMIO) },
  { type: 'lavaquita', id: 'lavaquita', name: 'La Vaquita', kind: 'supermercado', site: 'https://vaquitaexpress.com.co', cities: ['medellin'] },
  { type: 'elsuper', id: 'elsuper', name: 'El Súper', kind: 'supermercado', site: 'https://elsuper.com.co', collection: 'elsuper', cities: ['bucaramanga'] },
  // Droguerías nacionales no-VTEX
  { type: 'farmatodo', id: 'farmatodo', name: 'Farmatodo', kind: 'drogueria', site: 'https://www.farmatodo.com.co', app_id: 'VCOJEYD2PO', api_key: 'eb9544fe7bfe7ec4c1aa5e5bf7740feb', index: 'products-colombia' },
  { type: 'cruzverde', id: 'cruzverde', name: 'Cruz Verde', kind: 'drogueria', site: 'https://www.cruzverde.com.co', api_root: 'https://api.cruzverde.com.co' },
] as const;

export function storeCatalog(): { id: string; name: string; kind: string }[] {
  return STORES.map((s) => ({ id: s.id, name: s.name, kind: s.kind }));
}

function shortError(storeName: string, error: unknown): string {
  const msg = error instanceof Error ? error.message : String(error);
  if (msg.includes('Timeout') || msg.includes('timeout') || msg.includes('aborted')) {
    return `${storeName} tardó demasiado`;
  }
  return `${storeName}: ${msg.slice(0, 140)}`;
}

export async function searchStores(query: string, city: City, limit = 16, include: (storeId: string) => boolean = () => true): Promise<StoreOutcome[]> {
  const tasks = STORES.filter((store) => atiende(store, city.id) && include(store.id)).map(async (store): Promise<StoreOutcome> => {
    try {
      let offers: Offer[] = [];
      if (store.type === 'vtex') {
        offers = await searchVtex(store, query, city, limit);
      } else if (store.type === 'algolia') {
        offers = await searchAlgolia(store, query, limit);
      } else if (store.type === 'falabella') {
        offers = await searchFalabella(store, query, limit);
      } else if (store.type === 'pricesmart') {
        offers = await searchPricesmart(store, query, city, limit);
      } else if (store.type === 'homecenter') {
        offers = await searchHomecenter(store, query, limit, city);
      } else if (store.type === 'farmatodo') {
        offers = await searchFarmatodo(store, query, city, limit);
      } else if (store.type === 'cruzverde') {
        offers = await searchCruzverde(store, query, city, limit);
      } else if (store.type === 'makro') {
        offers = await searchMakro(store, query, city, limit);
      } else if (store.type === 'canaveral') {
        offers = await searchCanaveral(store, query, limit);
      } else if (store.type === 'mercamio') {
        offers = await searchMercamio(store, query, city, limit);
      } else if (store.type === 'lavaquita') {
        offers = await searchLaVaquita(store, query, limit);
      } else if (store.type === 'elsuper') {
        offers = await searchElSuper(store, query, limit);
      }
      return {
        store_id: store.id,
        store_name: store.name,
        kind: store.kind,
        offers,
      };
    } catch (err) {
      return {
        store_id: store.id,
        store_name: store.name,
        kind: store.kind,
        offers: [],
        error: shortError(store.name, err),
      };
    }
  });

  return Promise.all(tasks);
}

// Busca la consulta principal y sus sinónimos de categoría, y une los resultados por tienda.
export async function searchWithAlternates(query: string, city: City, limit = 16, include?: (storeId: string) => boolean): Promise<StoreOutcome[]> {
  const queries = [query, ...alternatesFor(query)];
  const lists = await Promise.all(queries.map((q) => searchStores(q, city, limit, include)));
  return mergeOutcomes(lists);
}

export function mergeOutcomes(lists: StoreOutcome[][]): StoreOutcome[] {
  const byStore = new Map<string, StoreOutcome>();
  for (const outcomes of lists) {
    for (const outcome of outcomes) {
      const current = byStore.get(outcome.store_id);
      if (!current) {
        byStore.set(outcome.store_id, { ...outcome, offers: [...outcome.offers] });
        continue;
      }
      current.offers.push(...outcome.offers);
      if (current.offers.length > 0) current.error = null;
      else if (outcome.error) current.error = outcome.error;
    }
  }
  return [...byStore.values()];
}
