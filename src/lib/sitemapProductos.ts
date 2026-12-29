// Productos que van en sitemap-productos.xml: los que se pueden comparar entre cadenas distintas.
// La selección está en public.catalogo_sitemap (scripts/catalogo/plp.sql).
import { conexion } from './catalogoPlp';
import { enlaceProducto } from './enlaceProducto';
import { limpiarNombre } from './tiendasHome';

const BASE = 'https://mercadolista.com';
/** Google no acepta más direcciones en un solo archivo. */
const MAX_URLS = 50_000;
// El catálogo cambia una vez al día.
const GUARDAR_MS = 6 * 3600_000;

let guardado: { vence: number; urls: string[] } | null = null;
let enCurso: Promise<string[]> | null = null;

/** Direcciones de producto, sin repetir. Se saltan los códigos que no tienen página. */
export function direcciones(filas: [ean: string, nombre: string][]): string[] {
  const urls = new Map<string, string>();
  for (const [ean, nombre] of filas) {
    // El mismo arreglo del nombre que hace la página, para que coincida con su dirección canónica.
    const ruta = enlaceProducto(ean, limpiarNombre(nombre));
    const codigo = ruta?.match(/\d+$/)?.[0];
    if (ruta && codigo && !urls.has(codigo)) urls.set(codigo, `${BASE}${ruta}`);
  }
  if (urls.size > MAX_URLS) console.warn(`sitemap-productos: ${urls.size} productos; solo caben ${MAX_URLS}`);
  return [...urls.values()].slice(0, MAX_URLS);
}

async function pedir({ url, key }: { url: string; key?: string }): Promise<string[]> {
  const res = await fetch(`${url}/rest/v1/rpc/catalogo_sitemap`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(key ? { apikey: key, Authorization: `Bearer ${key}` } : {}) },
    body: '{}',
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`${res.status} ${(await res.text()).slice(0, 200)}`);
  const urls = direcciones(await res.json());
  // Vacío quiere decir que las copias están viejas, no que ya no haya productos.
  if (!urls.length) throw new Error('el catálogo no devolvió productos');
  return urls;
}

/** null si el catálogo está apagado. Lanza si falla y no hay una lista anterior que sirva. */
export async function urlsProductos(): Promise<string[] | null> {
  const con = conexion();
  if (!con) return null;
  if (guardado && guardado.vence > Date.now()) return guardado.urls;
  enCurso ??= pedir(con).finally(() => { enCurso = null; });
  try {
    guardado = { vence: Date.now() + GUARDAR_MS, urls: await enCurso };
  } catch (err) {
    if (!guardado) throw err;
    console.error('sitemap-productos: se usa la lista anterior:', err instanceof Error ? err.message : err);
    guardado.vence = Date.now() + 10 * 60_000;
  }
  return guardado.urls;
}
