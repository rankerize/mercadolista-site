import type { APIRoute } from 'astro';
import { checkRateLimit, rateLimitResponse } from '../../../lib/rateLimit';
import { getAdminDb } from '../../../lib/firebaseAdmin';
import {
  COLECCION,
  armarCorreoConfirmacion,
  hashToken,
  idSuscriptor,
  nuevoToken,
  validarSuscripcion,
} from '../../../lib/alertas';
import { enviarCorreo, siteUrl } from '../../../lib/email';

const MINUTOS_ENTRE_CONFIRMACIONES = 10;

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

/**
 * Alta o cambio de preferencias. Lo pedido queda en `propuesta` y solo se aplica cuando
 * el dueño del correo lo confirma: nadie puede tocar la suscripción de otra persona.
 */
export const POST: APIRoute = async ({ request }) => {
  const limit = checkRateLimit(request, { prefix: 'api-alertas', windowMs: 60_000, max: 5 });
  if (!limit.allowed) return rateLimitResponse(limit);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    body = null;
  }
  if (!body || typeof body !== 'object') {
    return json({ ok: false, error: 'Envía los datos en formato JSON.' }, 400);
  }

  const validacion = validarSuscripcion(body as Record<string, unknown>);
  if (!validacion.ok) return json({ ok: false, error: validacion.error }, 422);
  const { email, categorias, precioMax } = validacion.valor;

  // Siempre el mismo mensaje, para no revelar qué correos están suscritos.
  const mensaje =
    'Te enviamos un correo con un enlace para confirmar. Revisa la carpeta de spam. ' +
    `Si ya pediste uno, espera ${MINUTOS_ENTRE_CONFIRMACIONES} minutos para pedir otro.`;

  try {
    const ref = getAdminDb().collection(COLECCION).doc(idSuscriptor(email));
    const previo = await ref.get();
    const ahora = new Date();

    // Evita que alguien llene de correos el buzón de otra persona.
    const ultimo = previo.get('confirmSentAt');
    if (ultimo && ahora.getTime() - ultimo.toMillis() < MINUTOS_ENTRE_CONFIRMACIONES * 60_000) {
      return json({ ok: true, mensaje });
    }

    const token = nuevoToken();
    const propuesta = { categorias, precioMax, consentAt: ahora };
    await ref.set(
      {
        email,
        propuesta,
        confirmHash: hashToken(token),
        estado: previo.get('estado') === 'activa' ? 'activa' : 'pendiente',
        tokenBaja: previo.get('tokenBaja') || nuevoToken(),
        createdAt: previo.get('createdAt') || ahora,
        updatedAt: ahora,
      },
      // mergeFields reemplaza `propuesta` completa y conserva el resto del documento.
      { mergeFields: ['email', 'propuesta', 'confirmHash', 'estado', 'tokenBaja', 'createdAt', 'updatedAt'] }
    );

    const site = siteUrl();
    await enviarCorreo({
      to: email,
      ...armarCorreoConfirmacion(`${site}/alertas?confirmar=${token}`, site, propuesta),
    });
    await ref.update({ confirmSentAt: ahora });

    return json({ ok: true, mensaje });
  } catch (error) {
    console.error('[alertas] alta fallida', error instanceof Error ? error.message : error);
    return json({ ok: false, error: 'No pudimos guardar tu suscripción. Intenta de nuevo en unos minutos.' }, 500);
  }
};
