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

/** Con qué buscar un producto en su tienda, en orden: el nombre completo a veces no lo trae. */
export function consultasDe(tipo: string, ruta: string, name: string): string[] {
  // PriceSmart encuentra por el número del producto (último tramo de la ruta), no por el nombre.
  if (tipo === 'pricesmart') return [ruta.split('/').pop()!];
  const numero = tipo === 'homecenter' ? /\/product\/(\d+)/.exec(ruta)?.[1] : undefined;
  // Sin números ni trozos sueltos («0 01», «L'Oréal»), que confunden al buscador de la tienda.
  const palabras = name.split(/\s+/).filter((p) => /^\p{L}{4,}$/u.test(p));
  return [...new Set([name, numero, palabras.slice(0, 3).join(' '), palabras[0]])].filter((q): q is string => !!q?.trim());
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
    for (const consulta of consultasDe(store.type, ruta, name)) {
      const [resultado] = await searchStores(consulta, city, 24, (id) => id === store_id);
      if (resultado.error) throw new Error(resultado.error);
      hallado = resultado.offers.find((o) => rutaProducto(store_id, o.url) === ruta);
      if (hallado) break;
    }
  }
  return hallado
    ? { store_id, store_name: store.name, name: hallado.name, url: limpia, price: hallado.price }
    : null;
}
