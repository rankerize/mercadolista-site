import type { APIRoute } from 'astro';
import { getAdminDb } from '../../../lib/firebaseAdmin';
import { COLECCION, hashToken, tokenValido } from '../../../lib/alertas';
import { COLECCION_SEGUIMIENTOS, claveCorreo, unirProductos } from '../../../lib/seguimiento';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

// Lo llama el botón de /alertas?confirmar=…, no el enlace del correo: los antivirus
// que abren los enlaces por su cuenta no deben poder confirmar por la persona.
export const POST: APIRoute = async ({ request }) => {
  const body = await request.json().catch(() => null);
  const invalido = { ok: false, error: 'El enlace no es válido o ya se usó.' };
  if (!tokenValido(body?.token)) return json(invalido, 400);

  try {
    const buscar = async (coleccion: string) =>
      (await getAdminDb().collection(coleccion).where('confirmHash', '==', hashToken(body.token)).limit(1).get()).docs[0];
    const ahora = new Date();

    const seguimiento = await buscar(COLECCION_SEGUIMIENTOS);
    if (seguimiento) {
      await seguimiento.ref.update({
        productos: unirProductos(seguimiento.get('productos'), seguimiento.get('propuesta')),
        estado: 'activa',
        propuesta: null,
        confirmHash: null,
        confirmSentAt: null,
        updatedAt: ahora,
      });
      const email = seguimiento.get('email');
      return json({
        ok: true,
        mensaje: '¡Listo! Te avisaremos cuando baje de precio.',
        // Este navegador ya demostró que el correo es suyo: no hay que confirmar cada producto.
        email,
        clave: claveCorreo(email),
      });
    }

    const doc = await buscar(COLECCION);
    if (!doc) return json(invalido, 400);
    await doc.ref.update({
      ...doc.get('propuesta'),
      estado: 'activa',
      propuesta: null,
      confirmHash: null,
      confirmedAt: ahora,
      updatedAt: ahora,
    });
    return json({ ok: true, mensaje: '¡Listo! Te enviaremos las ofertas de las categorías que elegiste.' });
  } catch (error) {
    console.error('[alertas] confirmación fallida', error instanceof Error ? error.message : error);
    return json({ ok: false, error: 'No pudimos confirmar. Intenta de nuevo en unos minutos.' }, 500);
  }
};
