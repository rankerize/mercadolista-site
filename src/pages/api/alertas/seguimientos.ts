import type { APIRoute } from 'astro';
import { findCity } from '../../../lib/cities';
import { getAdminDb } from '../../../lib/firebaseAdmin';
import { MAX_POR_LOTE, enviarLote, siteUrl } from '../../../lib/email';
import { tokensIguales } from '../../../lib/alertas';
import { masBaratoEntreTiendas } from '../../../lib/producto';
import { precioActual } from '../../../lib/productoTienda';
import {
  COLECCION_SEGUIMIENTOS,
  armarCorreoBajada,
  bajoLoSuficiente,
  type Bajada,
  type Seguido,
  type Seguidos,
} from '../../../lib/seguimiento';

// Revisión diaria de productos seguidos; se llama igual que enviar.ts.
// Solo sale correo para quien sigue un producto que bajó lo suficiente.
const PRODUCTOS_A_LA_VEZ = 6;

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

export const POST: APIRoute = async ({ request }) => {
  const secreto = process.env.CRON_SECRET;
  if (!secreto) return json({ ok: false, error: 'CRON_SECRET no está configurado' }, 503);
  if (!tokensIguales(request.headers.get('authorization') || '', `Bearer ${secreto}`)) {
    return json({ ok: false, error: 'No autorizado' }, 401);
  }

  try {
    const snap = await getAdminDb().collection(COLECCION_SEGUIMIENTOS).where('estado', '==', 'activa').get();
    const productosDe = (d: (typeof snap.docs)[number]) => Object.entries((d.get('productos') ?? {}) as Seguidos);

    // Cada producto se consulta una sola vez por ciudad aunque lo sigan muchas personas.
    const llave = (id: string, p: Seguido) => `${p.general ? `todas|${p.ean}` : id}|${p.city}`;
    const unicos = [...new Map(snap.docs.flatMap(productosDe).map(([id, p]) => [llave(id, p), p]))];
    const precios = new Map<string, { precio: number; donde?: Bajada['donde'] }>();
    let sinPrecio = 0;
    for (let i = 0; i < unicos.length; i += PRODUCTOS_A_LA_VEZ) {
      await Promise.all(
        unicos.slice(i, i + PRODUCTOS_A_LA_VEZ).map(async ([k, p]) => {
          const ciudad = findCity(p.city);
          const hallado = await (p.general
            ? masBaratoEntreTiendas(p.ean!, ciudad, { tienda: p.store_id, url: p.url }, p.name).then(
                (r) => r && { precio: r.mejor.precio, donde: { store_name: r.mejor.nombre, url: r.mejor.url } },
              )
            : precioActual(p, ciudad).then((r) => r && { precio: r.price })
          ).catch(() => null);
          // Agotado o tienda caída: se sigue y se revisa mañana.
          if (hallado) precios.set(k, hallado);
          else sinPrecio++;
        })
      );
    }

    const pendientes = snap.docs.flatMap((doc) => {
      const bajadas: Bajada[] = productosDe(doc).flatMap(([id, producto]) => {
        const hoy = precios.get(llave(id, producto));
        return hoy && bajoLoSuficiente(producto.base, hoy.precio, producto)
          ? [{ id, producto, actual: hoy.precio, donde: hoy.donde }]
          : [];
      });
      if (bajadas.length === 0) return [];
      const urlBaja = `${siteUrl()}/alertas?baja=${doc.get('tokenBaja')}`;
      const correo = {
        to: doc.get('email') as string,
        ...armarCorreoBajada(bajadas, urlBaja),
        headers: { 'List-Unsubscribe': `<${urlBaja}>` },
      };
      return [{ ref: doc.ref, bajadas, correo }];
    });

    let enviados = 0;
    let errores = 0;
    for (let i = 0; i < pendientes.length; i += MAX_POR_LOTE) {
      const lote = pendientes.slice(i, i + MAX_POR_LOTE);
      try {
        await enviarLote(lote.map((p) => p.correo));
        enviados += lote.length;
      } catch (error) {
        errores += lote.length;
        console.error('[seguimientos] lote fallido', error instanceof Error ? error.message : error);
        continue;
      }
      // El precio avisado pasa a ser el de partida: no se repite el aviso hasta otra bajada igual.
      const marcados = await Promise.allSettled(
        lote.map((p) => p.ref.update(Object.fromEntries(p.bajadas.map((b) => [`productos.${b.id}.base`, b.actual]))))
      );
      const sinMarcar = marcados.filter((m) => m.status === 'rejected').length;
      if (sinMarcar) console.error(`[seguimientos] ${sinMarcar} avisos enviados quedaron sin marcar`);
    }

    return json(
      { ok: errores === 0, personas: snap.size, productos: unicos.length, sinPrecio, enviados, errores },
      errores ? 502 : 200
    );
  } catch (error) {
    console.error('[seguimientos] revisión fallida', error instanceof Error ? error.message : error);
    return json({ ok: false, error: 'No se pudo completar la revisión' }, 500);
  }
};
