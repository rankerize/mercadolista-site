import type { City, Offer, StoreOutcome } from '../types';
import { type VtexStoreConfig, searchVtex } from './vtex';
import { type AlgoliaStoreConfig, searchAlgolia } from './algolia';
import { type FalabellaStoreConfig, searchFalabella } from './falabella';
import { type PricesmartStoreConfig, searchPricesmart } from './pricesmart';
import { alternatesFor } from '../categorySynonyms';

export type StoreDef = {
  /** Ids de `cities.ts` donde se consulta. Sin lista, la tienda es nacional. */
  cities?: readonly string[];
} & (
  | ({ type: 'vtex' } & VtexStoreConfig)
  | ({ type: 'algolia' } & AlgoliaStoreConfig)
  | ({ type: 'falabella' } & FalabellaStoreConfig)
  | ({ type: 'pricesmart' } & PricesmartStoreConfig)
);

export const atiende = (store: { cities?: readonly string[] }, cityId: string): boolean =>
  !store.cities || store.cities.includes(cityId);

// Un club por ciudad. En Bogotá, Salitre; en Cali, Cañasgordas; en Medellín, Las Américas.
const CLUBES_PRICESMART = {
  bogota: '6105', medellin: '6106', cali: '6102', barranquilla: '6101', bucaramanga: '6109', pereira: '6104',
};

export const STORES: readonly StoreDef[] = [
  { type: 'vtex', id: 'exito', name: 'Éxito', kind: 'supermercado', site: 'https://www.exito.com', api_root: 'https://exitocol.vtexcommercestable.com.br', region_root: 'https://exitocol.vtexcommercestable.com.br' },
  { type: 'vtex', id: 'carulla', name: 'Carulla', kind: 'supermercado', site: 'https://www.carulla.com', api_root: 'https://carulla.vtexcommercestable.com.br', region_root: 'https://carulla.vtexcommercestable.com.br' },
  { type: 'vtex', id: 'jumbo', name: 'Jumbo', kind: 'supermercado', site: 'https://www.jumbocolombia.com', api_root: 'https://www.jumbocolombia.com' },
  { type: 'vtex', id: 'olimpica', name: 'Olímpica', kind: 'supermercado', site: 'https://www.olimpica.com', api_root: 'https://www.olimpica.com' },
  { type: 'vtex', id: 'd1', name: 'D1', kind: 'supermercado', site: 'https://www.d1.com.co', api_root: 'https://www.d1.com.co' },
  { type: 'algolia', id: 'alkosto', name: 'Alkosto', kind: 'tecnologia', site: 'https://www.alkosto.com', home_url: 'https://www.alkosto.com/' },
  { type: 'algolia', id: 'ktronix', name: 'Ktronix', kind: 'tecnologia', site: 'https://www.ktronix.com', home_url: 'https://www.ktronix.com/' },
  { type: 'falabella', id: 'falabella', name: 'Falabella', kind: 'tecnologia', site: 'https://www.falabella.com.co' },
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
