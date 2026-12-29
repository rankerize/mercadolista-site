import type { City, Offer, StoreOutcome } from '../types';
import { type VtexStoreConfig, searchVtex } from './vtex';
import { type AlgoliaStoreConfig, searchAlgolia } from './algolia';
import { type FalabellaStoreConfig, searchFalabella } from './falabella';
import { type PricesmartStoreConfig, searchPricesmart } from './pricesmart';
import { type CanaveralStoreConfig, searchCanaveral } from './canaveral';
import { type CruzverdeStoreConfig, searchCruzverde } from './cruzverde';
import { type ElSuperStoreConfig, searchElSuper } from './elsuper';
import { type FarmatodoStoreConfig, searchFarmatodo } from './farmatodo';
import { type HomecenterStoreConfig, searchHomecenter } from './homecenter';
import { type LaVaquitaStoreConfig, searchLaVaquita } from './lavaquita';
import { type MakroStoreConfig, searchMakro } from './makro';
import { type MercamioStoreConfig, searchMercamio } from './mercamio';
import { alternatesFor } from '../categorySynonyms';
import { FICHAS } from '../fichasTiendas';

export type StoreDef = {
  /** Ids de `cities.ts` donde se consulta. Sin lista, la tienda es nacional. */
  cities?: readonly string[];
} & (
  | ({ type: 'vtex' } & VtexStoreConfig)
  | ({ type: 'algolia' } & AlgoliaStoreConfig)
  | ({ type: 'falabella' } & FalabellaStoreConfig)
  | ({ type: 'pricesmart' } & PricesmartStoreConfig)
  | ({ type: 'canaveral' } & CanaveralStoreConfig)
  | ({ type: 'cruzverde' } & CruzverdeStoreConfig)
  | ({ type: 'elsuper' } & ElSuperStoreConfig)
  | ({ type: 'farmatodo' } & FarmatodoStoreConfig)
  | ({ type: 'homecenter' } & HomecenterStoreConfig)
  | ({ type: 'lavaquita' } & LaVaquitaStoreConfig)
  | ({ type: 'makro' } & MakroStoreConfig)
  | ({ type: 'mercamio' } & MercamioStoreConfig)
);

export const atiende = (store: { cities?: readonly string[] }, cityId: string): boolean =>
  !store.cities || store.cities.includes(cityId);

// «(socios)» avisa en los resultados que se necesita membresía.
export const STORES: readonly StoreDef[] = FICHAS.map((f) => ({
  id: f.id, name: f.soloSocios ? `${f.nombre} (socios)` : f.nombre, kind: f.clase, site: f.sitio, cities: f.ciudades, ...f.conexion,
}));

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
      } else if (store.type === 'canaveral') {
        offers = await searchCanaveral(store, query, city, limit);
      } else if (store.type === 'cruzverde') {
        offers = await searchCruzverde(store, query, city, limit);
      } else if (store.type === 'elsuper') {
        offers = await searchElSuper(store, query, limit);
      } else if (store.type === 'farmatodo') {
        offers = await searchFarmatodo(store, query, city, limit);
      } else if (store.type === 'homecenter') {
        offers = await searchHomecenter(store, query, limit, city);
      } else if (store.type === 'lavaquita') {
        offers = await searchLaVaquita(store, query, limit);
      } else if (store.type === 'makro') {
        offers = await searchMakro(store, query, city, limit);
      } else if (store.type === 'mercamio') {
        offers = await searchMercamio(store, query, city, limit);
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
