import type { APIRoute } from 'astro';
import { checkRateLimit, rateLimitResponse } from '../../../lib/rateLimit';
import { correoDeSesion, getAdminDb } from '../../../lib/firebaseAdmin';
import { idSuscriptor } from '../../../lib/alertas';
import { BAJADA_PORCENTAJE } from '../../../lib/alertasLimites';
import { findCity } from '../../../lib/cities';
import { masBaratoEntreTiendas } from '../../../lib/producto';
import { precioActual } from '../../../lib/productoTienda';
import { COLECCION_SEGUIMIENTOS, type Seguido, type Seguidos } from '../../../lib/seguimiento';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

/** Lo que cuesta hoy; null si la tienda no responde o ya no lo vende. */
async function precioDeHoy(p: Seguido): Promise<{ precio: number; tienda: string; url: string } | null> {
  const ciudad = findCity(p.city);
  try {
    if (p.general) {
      const entre = await masBaratoEntreTiendas(p.ean!, ciudad, { tienda: p.store_id, url: p.url }, p.name);
      return entre && { precio: entre.mejor.precio, tienda: entre.mejor.nombre, url: entre.mejor.url };
    }
    const hallado = await precioActual(p, ciudad);
    return hallado && { precio: hallado.price, tienda: hallado.store_name, url: hallado.url };
  } catch {
    return null;
  }
}

/** Los productos que sigue quien tiene la sesión de Google; con `quitar`, deja de seguir uno. */
export const POST: APIRoute = async ({ request }) => {
  const limit = checkRateLimit(request, { prefix: 'api-mis-alertas', windowMs: 60_000, max: 60 });
  if (!limit.allowed) return rateLimitResponse(limit);

  const body = await request.json().catch(() => null);
  const email = typeof body?.idToken === 'string' ? await correoDeSesion(body.idToken) : null;
  if (!email) return json({ ok: false, error: 'Inicia sesión con Google para ver tus alertas.' }, 401);

  try {
    const ref = getAdminDb().collection(COLECCION_SEGUIMIENTOS).doc(idSuscriptor(email));
    const previo = await ref.get();
    let productos: Seguidos = previo.get('productos') ?? {};

    // El precio de hoy se pide de a uno: la lista no espera a las tiendas.
    if (typeof body.precioDe === 'string') {
      const seguido = productos[body.precioDe];
      return json({ ok: true, hoy: seguido ? await precioDeHoy(seguido) : null });
    }

    const quitar = typeof body.quitar === 'string' ? body.quitar : null;
    if (quitar && productos[quitar]) {
      const { [quitar]: _quitado, ...resto } = productos;
      // También de lo pendiente de confirmar: si no, un enlace viejo lo traería de vuelta.
      const { [quitar]: _pendiente, ...propuesta } = (previo.get('propuesta') ?? {}) as Seguidos;
      productos = resto;
      // Sin nada que seguir se borra todo, como en la baja: no queda guardado el correo.
      if (!Object.keys(resto).length && !Object.keys(propuesta).length) await ref.delete();
      else await ref.update({ productos: resto, propuesta });
    }

    return json({
      ok: true,
      productos: Object.entries(productos).map(([id, p]) => ({
        id,
        name: p.name,
        tienda: p.general ? 'Cualquier tienda' : p.store_name,
        url: p.url,
        base: p.base,
        // El precio más alto con el que ya se avisa.
        deseado: p.meta || Math.floor((p.base * (100 - (p.porcentaje || BAJADA_PORCENTAJE))) / 100),
        condicion: p.meta ? 'El que elegiste' : `${p.porcentaje || BAJADA_PORCENTAJE} % menos`,
      })),
    });
  } catch (error) {
    console.error('[mis-alertas] fallo', error instanceof Error ? error.message : error);
    return json({ ok: false, error: 'No pudimos consultar tus alertas. Intenta de nuevo en unos minutos.' }, 500);
  }
};
