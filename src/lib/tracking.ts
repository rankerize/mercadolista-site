/**
 * Seguimiento de productos en Supabase. Por ahora solo en modo de prueba local.
 * Tablas: supabase/migrations/20261201000000_productos_seguidos.sql
 */
import { getSupabaseClient } from './supabaseAuth';

export interface FollowableOffer {
  store_id: string;
  store_name: string;
  name: string;
  brand?: string | null;
  ean?: string | null;
  url: string;
  image?: string | null;
  price: number;
}

export interface PricePoint {
  price: number;
  list_price: number | null;
  checked_at: string;
}

export interface TrackedProduct {
  id: string;
  store_name: string;
  product_name: string;
  brand: string | null;
  url: string;
  image: string | null;
  city: string;
  initial_price: number;
  created_at: string;
  price_history: PricePoint[];
}

export type FollowResult = 'followed' | 'already' | 'login-required';

const MISSING_TABLES = ['42P01', 'PGRST205'];

export function isWebUrl(value: unknown): value is string {
  return typeof value === 'string' && /^https?:\/\//i.test(value);
}

const cut = (value: unknown, max: number) => String(value ?? '').trim().slice(0, max);

/** Prepara la fila. Lanza un error si la oferta no sirve para seguirla. */
export function toTrackedRow(offer: FollowableOffer, city: string) {
  const price = Number(offer.price);
  const row = {
    store_id: cut(offer.store_id, 60),
    store_name: cut(offer.store_name, 120),
    product_name: cut(offer.name, 400),
    brand: cut(offer.brand, 120) || null,
    ean: cut(offer.ean, 32) || null,
    url: String(offer.url ?? '').trim(),
    image: isWebUrl(offer.image) && offer.image.length <= 2000 ? offer.image : null,
    city: cut(city, 60) || 'bogota',
    initial_price: price,
  };
  if (!row.store_id || !row.store_name || !row.product_name || !isWebUrl(row.url) || row.url.length > 2000
      || !Number.isFinite(price) || price <= 0) {
    throw new Error('Esta oferta no tiene los datos necesarios para seguirla.');
  }
  return row;
}

function explain(error: { code?: string; message?: string }): Error {
  if (error.code && MISSING_TABLES.includes(error.code)) {
    return new Error('Todavía no se han creado las tablas de seguimiento en Supabase.');
  }
  return new Error(error.message || 'No se pudo completar la operación.');
}

async function signedInClient() {
  const client = await getSupabaseClient();
  const { data } = await client.auth.getSession();
  return data.session ? client : null;
}

export async function followOffer(offer: FollowableOffer, city: string): Promise<FollowResult> {
  const row = toTrackedRow(offer, city);
  const client = await signedInClient();
  if (!client) return 'login-required';
  const { error } = await client.from('tracked_products').insert(row);
  if (!error) return 'followed';
  if (error.code === '23505') return 'already';
  throw explain(error);
}

/** Devuelve null si no hay sesión. */
export async function listTracked(): Promise<TrackedProduct[] | null> {
  const client = await signedInClient();
  if (!client) return null;
  const { data, error } = await client
    .from('tracked_products')
    .select('id, store_name, product_name, brand, url, image, city, initial_price, created_at, price_history(price, list_price, checked_at)')
    .order('created_at', { ascending: false });
  if (error) throw explain(error);
  return (data || []) as unknown as TrackedProduct[];
}

export async function unfollow(id: string): Promise<void> {
  const client = await signedInClient();
  if (!client) throw new Error('Inicia sesión para continuar.');
  const { error } = await client.from('tracked_products').delete().eq('id', id);
  if (error) throw explain(error);
}

export function latestPrice(product: Pick<TrackedProduct, 'initial_price' | 'price_history'>): number {
  const sorted = [...(product.price_history || [])].sort((a, b) => a.checked_at.localeCompare(b.checked_at));
  return Number(sorted.at(-1)?.price ?? product.initial_price);
}

/** Cuánto cambió respecto al precio de cuando se empezó a seguir. */
export function priceChange(initial: number, current: number): { diff: number; percent: number } {
  const diff = Number(current) - Number(initial);
  return { diff, percent: Number(initial) > 0 ? Math.round((diff / Number(initial)) * 1000) / 10 : 0 };
}

export function lastCheck(product: Pick<TrackedProduct, 'created_at' | 'price_history'>): string {
  return (product.price_history || []).map((p) => p.checked_at).sort().at(-1) || product.created_at;
}
