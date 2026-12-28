// Lógica pura de las alertas de ofertas: validación, tokens y armado del correo.
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { TAX } from './taxonomy';
import { escapeHtml } from './normalize';
import { MAX_CATEGORIAS } from './alertasLimites';
import type { OfertaResumen } from './alertasOfertas';

export const COLECCION = 'alertas_suscriptores';
export const PRECIO_MAX_LIMITE = 10_000_000; // COP
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export interface SuscripcionValida {
  email: string;
  categorias: string[];
  precioMax: number | null;
}

export type ResultadoValidacion =
  | { ok: true; valor: SuscripcionValida }
  | { ok: false; error: string };

/** El correo normalizado, o null si no es válido. */
export function correoValido(valor: unknown): string | null {
  const email = typeof valor === 'string' ? valor.trim().toLowerCase() : '';
  return email.length <= 254 && EMAIL_RE.test(email) ? email : null;
}

export function validarSuscripcion(entrada: Record<string, unknown>): ResultadoValidacion {
  const email = correoValido(entrada.email);
  if (!email) return { ok: false, error: 'Escribe un correo válido.' };

  const crudas = Array.isArray(entrada.categorias) ? entrada.categorias : [];
  const categorias = [...new Set(crudas.filter((c): c is string => typeof c === 'string'))];
  if (categorias.length === 0) {
    return { ok: false, error: 'Elige al menos una categoría.' };
  }
  if (categorias.length > MAX_CATEGORIAS) {
    return { ok: false, error: `Puedes elegir hasta ${MAX_CATEGORIAS} categorías.` };
  }
  if (!categorias.every((c) => Object.prototype.hasOwnProperty.call(TAX, c))) {
    return { ok: false, error: 'Hay una categoría que no existe.' };
  }

  let precioMax: number | null = null;
  const crudoPrecio = entrada.precioMax;
  if (crudoPrecio !== undefined && crudoPrecio !== null && crudoPrecio !== '') {
    const n = Number(crudoPrecio);
    if (!Number.isFinite(n) || n <= 0 || n > PRECIO_MAX_LIMITE) {
      return { ok: false, error: 'El precio máximo debe ser un número mayor que cero.' };
    }
    precioMax = Math.round(n);
  }

  const consentimiento = entrada.consentimiento;
  if (!(consentimiento === true || consentimiento === 'true' || consentimiento === 'on')) {
    return { ok: false, error: 'Necesitamos tu permiso para enviarte las alertas.' };
  }

  return { ok: true, valor: { email, categorias, precioMax } };
}

/** Id del documento: hash del correo, así el correo no aparece como id. */
export function idSuscriptor(email: string): string {
  return createHash('sha256').update(email.trim().toLowerCase()).digest('hex');
}

export function nuevoToken(): string {
  return randomBytes(24).toString('hex');
}

export function tokenValido(token: unknown): token is string {
  return typeof token === 'string' && /^[a-f0-9]{48}$/.test(token);
}

export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export function tokensIguales(a: string, b: string): boolean {
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  return ba.length === bb.length && timingSafeEqual(ba, bb);
}

export interface SeccionCorreo {
  titulo: string;
  ofertas: OfertaResumen[];
}

const cop = (n: number) =>
  new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(n);

const porUnidad = (u: NonNullable<OfertaResumen['unitario']>) => `${cop(u.precio)} ${u.por}`;

export function armarCorreoOfertas(
  secciones: SeccionCorreo[],
  urlBaja: string,
  siteUrl: string
): { subject: string; html: string; text: string } {
  const conOfertas = secciones.filter((s) => s.ofertas.length > 0);
  const bloquesHtml = conOfertas
    .map(
      (s) => `
      <h2 style="font-size:18px;margin:24px 0 8px;">${escapeHtml(s.titulo)}</h2>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;">
        ${s.ofertas
          .map(
            (o) => `<tr>
          <td style="padding:8px 0;border-bottom:1px solid #eee;">
            <a href="${escapeHtml(o.url)}" style="color:#1a1a1a;text-decoration:none;">${escapeHtml(o.name)}</a>
            <div style="color:#666;font-size:13px;">${escapeHtml(o.store_name)}</div>
          </td>
          <td style="padding:8px 0;border-bottom:1px solid #eee;text-align:right;vertical-align:top;white-space:nowrap;"><strong>${cop(o.price)}</strong>${o.unitario ? `<div style="color:#666;font-size:13px;">${porUnidad(o.unitario)}</div>` : ''}</td>
        </tr>`
          )
          .join('')}
      </table>`
    )
    .join('');

  const html = `<!doctype html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"></head><body style="font-family:Arial,sans-serif;color:#1a1a1a;max-width:640px;margin:0 auto;padding:16px;">
  <h1 style="font-size:22px;">Ofertas más económicas hoy</h1>
  <p>Estos son los productos que más rinden por su precio en las categorías que elegiste. Cuando la tienda publica el contenido, comparamos el precio por kilo, litro o unidad.</p>
  ${bloquesHtml}
  <p style="margin-top:32px;font-size:12px;color:#666;">
    Recibes este correo porque te suscribiste en <a href="${escapeHtml(siteUrl)}/alertas">${escapeHtml(siteUrl)}/alertas</a>.
    Para dejar de recibirlos: <a href="${escapeHtml(urlBaja)}">darse de baja</a>.
  </p>
</body></html>`;

  const text = [
    'Ofertas más económicas hoy',
    '',
    ...conOfertas.flatMap((s) => [
      s.titulo,
      ...s.ofertas.map((o) => `- ${o.name} (${o.store_name}): ${cop(o.price)}${o.unitario ? `, ${porUnidad(o.unitario)}` : ''} ${o.url}`),
      '',
    ]),
    `Para darte de baja: ${urlBaja}`,
  ].join('\n');

  return { subject: 'Ofertas más económicas hoy · Mercado Lista', html, text };
}

export function armarCorreoConfirmacion(
  urlConfirmar: string,
  siteUrl: string,
  { categorias, precioMax }: Pick<SuscripcionValida, 'categorias' | 'precioMax'>
) {
  const detalle =
    categorias.map((c) => TAX[c].nombre).join(', ') +
    (precioMax === null ? '' : ` (hasta ${cop(precioMax)} por producto)`);
  const html = `<!doctype html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"></head><body style="font-family:Arial,sans-serif;color:#1a1a1a;max-width:640px;margin:0 auto;padding:16px;">
  <h1 style="font-size:22px;">Confirma tu suscripción</h1>
  <p>Pulsa el botón para recibir por correo las ofertas más económicas de:</p>
  <p><strong>${escapeHtml(detalle)}</strong></p>
  <p>Si ya recibías alertas, esta selección reemplaza la anterior.</p>
  <p><a href="${escapeHtml(urlConfirmar)}" style="display:inline-block;background:#1a7f37;color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:bold;">Confirmar suscripción</a></p>
  <p style="font-size:12px;color:#666;">Si no fuiste tú, ignora este correo: no cambiaremos nada. Sitio: ${escapeHtml(siteUrl)}</p>
</body></html>`;
  const text = `Confirma tu suscripción a Mercado Lista.\n\nCategorías: ${detalle}\n${urlConfirmar}\n\nSi no fuiste tú, ignora este correo: no cambiaremos nada.`;
  return { subject: 'Confirma tu suscripción · Mercado Lista', html, text };
}
