// Seguimiento de productos: se avisa por correo cuando uno baja lo suficiente.
import { createHash, createHmac } from 'node:crypto';
import { escapeHtml } from './normalize';
import { tokensIguales } from './alertas';
import type { ProductoTienda } from './productoTienda';
import { BAJADA_PORCENTAJE, MAX_SEGUIDOS } from './alertasLimites';

export const COLECCION_SEGUIMIENTOS = 'alertas_seguimientos';

export interface Seguido extends Omit<ProductoTienda, 'price'> {
  city: string;
  /** Precio al empezar a seguirlo, o el del último aviso. Las subidas no lo cambian. */
  base: number;
  /** La condición elegida: un porcentaje de bajada, o el precio que se quiere pagar. */
  porcentaje?: number | null;
  meta?: number | null;
  /** Se mira el precio más bajo del mismo código de barras en todas las tiendas, no solo en esta. */
  general?: boolean;
  ean?: string | null;
}
export type Condicion = Pick<Seguido, 'porcentaje' | 'meta' | 'general'>;
export type Seguidos = Record<string, Seguido>;

export const idProducto = (p: { store_id: string; url: string }) =>
  createHash('sha256').update(`${p.store_id}|${p.url}`).digest('hex').slice(0, 16);

// Con precio deseado también tiene que ser menor que el de partida: así no se repite el mismo aviso.
export const bajoLoSuficiente = (base: number, actual: number, { porcentaje, meta }: Condicion = {}) =>
  actual > 0 && (meta
    ? actual <= meta && actual < base
    : actual * 100 <= base * (100 - (porcentaje || BAJADA_PORCENTAJE)));

export function unirProductos(actuales: Seguidos | null | undefined, nuevos: Seguidos | null | undefined): Seguidos {
  // Los que ya estaban van primero, y volver a seguir algo no cambia su precio de partida,
  // solo la condición.
  const unidos = Object.entries({ ...actuales, ...nuevos, ...actuales }).map(([id, producto]) => {
    const nuevo = nuevos?.[id];
    // Al pasar de una tienda a todas (o al revés) el precio de partida es otro.
    if (nuevo && Boolean(nuevo.general) !== Boolean(producto.general)) return [id, nuevo];
    return [id, nuevo ? { ...producto, porcentaje: nuevo.porcentaje ?? null, meta: nuevo.meta ?? null } : producto];
  });
  return Object.fromEntries(unidos.slice(0, MAX_SEGUIDOS));
}

/** Prueba de que un navegador ya confirmó este correo. */
export function claveCorreo(email: string): string | null {
  const secreto = process.env.CRON_SECRET;
  return secreto ? createHmac('sha256', secreto).update(`seguir:${email}`).digest('hex') : null;
}

export function claveValida(email: string, clave: unknown): boolean {
  const esperada = claveCorreo(email);
  return Boolean(esperada) && typeof clave === 'string' && tokensIguales(clave, esperada!);
}

const cop = (n: number) =>
  new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(n);

export const textoCondicion = ({ porcentaje, meta, general }: Condicion) =>
  (meta ? `cuando esté en ${cop(meta)} o menos` : `si baja ${porcentaje || BAJADA_PORCENTAJE} % o más`) +
  (general ? ' en cualquier tienda' : '');

const pagina = (cuerpo: string) => `<!doctype html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"></head><body style="font-family:Arial,sans-serif;color:#1a1a1a;max-width:640px;margin:0 auto;padding:16px;">
${cuerpo}
</body></html>`;

const boton = (url: string, texto: string) =>
  `<a href="${escapeHtml(url)}" style="display:inline-block;background:#1a7f37;color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:bold;">${texto}</a>`;

export function armarCorreoSeguir(url: string, producto: Seguido) {
  const detalle = producto.general
    ? `${producto.name}, hoy desde ${cop(producto.base)}`
    : `${producto.name} en ${producto.store_name}, hoy a ${cop(producto.base)}`;
  return {
    subject: 'Confirma el aviso de precio · Mercado Lista',
    html: pagina(`  <h1 style="font-size:22px;">Confirma el aviso de precio</h1>
  <p>Te escribiremos solo ${textoCondicion(producto)}:</p>
  <p><strong>${escapeHtml(detalle)}</strong></p>
  <p>${boton(url, 'Confirmar aviso')}</p>
  <p style="font-size:12px;color:#666;">Si no fuiste tú, ignora este correo: no te enviaremos nada más.</p>`),
    text: `Confirma el aviso de precio. Te escribiremos solo ${textoCondicion(producto)}.\n\n${detalle}\n${url}\n\nSi no fuiste tú, ignora este correo.`,
  };
}

export interface Bajada {
  id: string;
  producto: Seguido;
  actual: number;
  /** En los avisos de cualquier tienda, dónde está el precio. */
  donde?: { store_name: string; url: string };
}

export function armarCorreoBajada(bajadas: Bajada[], urlBaja: string) {
  const porcentaje = (b: Bajada) => Math.floor(((b.producto.base - b.actual) * 100) / b.producto.base);
  const html = bajadas
    .map(
      (b) => `  <div style="border-top:1px solid #eee;padding:16px 0;">
    <strong>${escapeHtml(b.producto.name)}</strong>
    <div style="color:#666;font-size:13px;">${escapeHtml((b.donde ?? b.producto).store_name)}</div>
    <p style="font-size:20px;margin:8px 0;"><strong>${cop(b.actual)}</strong> <span style="color:#666;font-size:15px;text-decoration:line-through;">${cop(b.producto.base)}</span> <span style="color:#1a7f37;font-size:15px;">bajó ${porcentaje(b)} %</span></p>
    <p>${boton((b.donde ?? b.producto).url, 'Ver en la tienda')}</p>
    <a href="${escapeHtml(`${urlBaja}&producto=${b.id}`)}" style="font-size:12px;color:#666;">Dejar de seguir este producto</a>
  </div>`
    )
    .join('\n');
  const text = bajadas
    .map((b) => `${b.producto.name} (${(b.donde ?? b.producto).store_name}): bajó ${porcentaje(b)} %, de ${cop(b.producto.base)} a ${cop(b.actual)}\n${(b.donde ?? b.producto).url}`)
    .join('\n\n');
  return {
    subject:
      bajadas.length === 1
        ? `Bajó ${porcentaje(bajadas[0])} %: ${bajadas[0].producto.name.slice(0, 80)}`
        : `Bajaron ${bajadas.length} productos que sigues`,
    html: pagina(`  <h1 style="font-size:22px;">${bajadas.length === 1 ? 'Bajó el precio de un producto que sigues' : 'Bajaron productos que sigues'}</h1>
${html}
  <p style="font-size:12px;color:#666;">El precio puede cambiar: confírmalo en la tienda. <a href="${escapeHtml(urlBaja)}">Dejar de seguir todo</a>.</p>`),
    text: `${text}\n\nPara dejar de seguir todo: ${urlBaja}`,
  };
}
