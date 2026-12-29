// Precio actual de un producto puntual, leído en su propia tienda.
import type { City } from './types';
import { STORES, searchStores } from './providers';
import { catalogVtex } from './providers/vtex';
import { fetchFalabella, parseFalabellaProduct } from './providers/falabella';

export interface ProductoTienda {
  store_id: string;
  store_name: string;
  name: string;
  url: string;
  price: number;
}

/** Ruta del producto si la dirección es de esa tienda; null si apunta a otro sitio. */
export function rutaProducto(storeId: string, url: string): string | null {
  const store = STORES.find((s) => s.id === storeId);
  if (!store) return null;
  try {
    const { protocol, hostname, pathname } = new URL(url);
    const propio = hostname.replace(/^www\./, '') === new URL(store.site).hostname.replace(/^www\./, '');
    if (protocol !== 'https:' || !propio) return null;
    if (store.type === 'vtex') return /^\/[^/]+\/p$/.test(pathname) ? pathname : null;
    if (store.type === 'falabella') return /^\/falabella-co\/product\/\d+(\/[^/]+)*$/.test(pathname) ? pathname : null;
    return pathname.length > 1 ? pathname : null;
  } catch {
    return null;
  }
}

/**
 * Null si la tienda ya no lo vende o está agotado. Lanza error si la tienda no responde.
 * El nombre solo hace falta en Alkosto y Ktronix, que no se pueden consultar por dirección.
 * PriceSmart tampoco, pero se busca por el número que trae la dirección.
 */
export async function precioActual(
  { store_id, url, name }: { store_id: string; url: string; name: string },
  city: City
): Promise<ProductoTienda | null> {
  const store = STORES.find((s) => s.id === store_id);
  const ruta = rutaProducto(store_id, url);
  if (!store || !ruta) return null;
  const limpia = `${store.site}${ruta}`;

  let hallado: { name: string; price: number } | null | undefined;
  if (store.type === 'vtex') {
    hallado = (await catalogVtex(store, ruta.slice(1), city, 1))[0];
  } else if (store.type === 'falabella') {
    hallado = parseFalabellaProduct(await fetchFalabella(limpia));
  } else {
    // PriceSmart encuentra por el número del producto (último tramo de la ruta), no por el nombre.
    const consulta = store.type === 'pricesmart' ? ruta.split('/').pop()! : name;
    const [resultado] = await searchStores(consulta, city, 24, (id) => id === store_id);
    if (resultado.error) throw new Error(resultado.error);
    hallado = resultado.offers.find((o) => rutaProducto(store_id, o.url) === ruta);
  }
  return hallado
    ? { store_id, store_name: store.name, name: hallado.name, url: limpia, price: hallado.price }
    : null;
}
