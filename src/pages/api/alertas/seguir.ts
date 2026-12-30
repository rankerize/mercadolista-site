import type { APIRoute } from 'astro';
import { checkRateLimit, rateLimitResponse } from '../../../lib/rateLimit';
import { findCity } from '../../../lib/cities';
import { correoDeSesion, getAdminDb } from '../../../lib/firebaseAdmin';
import { enviarCorreo, siteUrl } from '../../../lib/email';
import { correoValido, hashToken, idSuscriptor, nuevoToken } from '../../../lib/alertas';
import { BAJADA_PORCENTAJE, MAX_SEGUIDOS, PORCENTAJES } from '../../../lib/alertasLimites';
import { claveEan } from '../../../lib/homePrecios';
import { masBaratoEntreTiendas } from '../../../lib/producto';
import { precioActual, rutaProducto, type ProductoTienda } from '../../../lib/productoTienda';
import {
  COLECCION_SEGUIMIENTOS,
  armarCorreoSeguir,
  claveCorreo,
  claveValida,
  idProducto,
  textoCondicion,
  unirProductos,
  type Seguido,
  type Seguidos,
} from '../../../lib/seguimiento';

const MINUTOS_ENTRE_CONFIRMACIONES = 10;

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

/**
 * Seguir un producto. El precio de partida se lee en la tienda, nunca se toma del navegador.
 * La primera vez hay que confirmar el correo; después, el navegador que lo confirmó envía su clave.
 * Con sesión de Google no hay que confirmar: el correo ya está verificado.
 */
export const POST: APIRoute = async ({ request }) => {
  const limit = checkRateLimit(request, { prefix: 'api-seguir', windowMs: 60_000, max: 8 });
  if (!limit.allowed) return rateLimitResponse(limit);

  const body = await request.json().catch(() => null);
  const email = correoValido(body?.email);
  if (!email) return json({ ok: false, error: 'Escribe un correo válido.' }, 422);
  if (body.consentimiento !== true) {
    return json({ ok: false, error: 'Necesitamos tu permiso para enviarte el aviso.' }, 422);
  }
  const meta = body.meta === undefined || body.meta === null ? null : Number(body.meta);
  if (meta !== null && !(Number.isInteger(meta) && meta > 0)) {
    return json({ ok: false, error: 'Escribe el precio que quieres pagar.' }, 422);
  }
  const elegido = Number(body.porcentaje);
  const porcentaje = meta ? null : PORCENTAJES.includes(elegido) ? elegido : BAJADA_PORCENTAJE;
  const store_id = String(body.store_id ?? '');
  const url = String(body.url ?? '');
  const name = String(body.name ?? '').slice(0, 200);
  if (!rutaProducto(store_id, url)) return json({ ok: false, error: 'Este producto no se puede seguir.' }, 422);

  const ciudad = findCity(String(body.ciudad || 'bogota')) ?? findCity('bogota');
  let hallado: ProductoTienda | null = null;
  try {
    hallado = await precioActual({ store_id, url, name }, ciudad);
  } catch (error) {
    console.error('[seguir] tienda sin respuesta', store_id, error instanceof Error ? error.message : error);
  }
  if (!hallado) {
    return json({ ok: false, error: 'La tienda no nos mostró el precio de este producto. Intenta más tarde.' }, 422);
  }

  const { price, ...datos } = hallado;
  const general = body.general === true;
  const ean = general ? claveEan(body.ean) : '';
  let base = price;
  let donde = '';
  if (general) {
    const sinCodigo = 'No pudimos confirmar que sea el mismo producto en otras tiendas. Síguelo solo en esta.';
    if (ean.length < 8) return json({ ok: false, error: sinCodigo }, 422);
    const entre = await masBaratoEntreTiendas(ean, ciudad, { tienda: store_id, url }, name).catch(() => null);
    // El código llega del navegador: solo sirve si esta tienda también lo tiene con ese código.
    if (!entre?.precios.some((p) => p.tienda === store_id)) return json({ ok: false, error: sinCodigo }, 422);
    base = entre.mejor.precio;
    donde = ` en ${entre.mejor.nombre}`;
  }
  if (meta && meta >= base) {
    const hoy = base.toLocaleString('es-CO');
    return json({ ok: false, error: `Hoy está a $ ${hoy}${donde}. Escribe un precio menor.` }, 422);
  }
  const producto: Seguido = { ...datos, city: ciudad.id, base, porcentaje, meta, general, ean: ean || null };
  const nuevo: Seguidos = { [idProducto(producto)]: producto };

  try {
    const ref = getAdminDb().collection(COLECCION_SEGUIMIENTOS).doc(idSuscriptor(email));
    const previo = await ref.get();
    const ahora = new Date();
    const base = {
      email,
      tokenBaja: previo.get('tokenBaja') || nuevoToken(),
      createdAt: previo.get('createdAt') || ahora,
      updatedAt: ahora,
    };

    const conSesion = typeof body.idToken === 'string' && (await correoDeSesion(body.idToken)) === email;
    if (conSesion || claveValida(email, body.clave)) {
      const productos = unirProductos(previo.get('productos'), nuevo);
      if (!productos[idProducto(producto)]) {
        return json({ ok: false, error: `Puedes seguir hasta ${MAX_SEGUIDOS} productos. Deja de seguir alguno primero.` }, 409);
      }
      await ref.set({ ...base, estado: 'activa', productos }, { merge: true });
      // Con la clave, el navegador no vuelve a pedir el permiso en el siguiente producto.
      const clave = conSesion ? claveCorreo(email) : null;
      return json({ ok: true, mensaje: `Listo. Te escribimos ${textoCondicion(producto)}.`, ...(clave && { email, clave }) });
    }

    // Siempre el mismo mensaje, para no revelar qué correos siguen productos.
    const mensaje = 'Te enviamos un correo para confirmar el aviso. Si no lo ves, revisa la carpeta de spam.';
    const ultimo = previo.get('confirmSentAt');
    const reciente = ultimo && ahora.getTime() - ultimo.toMillis() < MINUTOS_ENTRE_CONFIRMACIONES * 60_000;
    // Dentro de los diez minutos, el correo ya enviado confirma también este producto.
    const token = reciente ? null : nuevoToken();
    await ref.set(
      {
        ...base,
        estado: previo.get('estado') || 'pendiente',
        propuesta: unirProductos(previo.get('propuesta'), nuevo),
        ...(token && { confirmHash: hashToken(token) }),
      },
      { merge: true }
    );
    if (token) {
      await enviarCorreo({ to: email, ...armarCorreoSeguir(`${siteUrl()}/alertas?confirmar=${token}`, producto) });
      await ref.update({ confirmSentAt: ahora });
    }
    return json({ ok: true, mensaje });
  } catch (error) {
    console.error('[seguir] fallo', error instanceof Error ? error.message : error);
    return json({ ok: false, error: 'No pudimos guardar el aviso. Intenta de nuevo en unos minutos.' }, 500);
  }
};
