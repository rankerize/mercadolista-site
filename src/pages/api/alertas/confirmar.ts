import type { APIRoute } from 'astro';
import { getAdminDb } from '../../../lib/firebaseAdmin';
import { COLECCION, hashToken, tokenValido } from '../../../lib/alertas';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

// Lo llama el botón de /alertas?confirmar=…, no el enlace del correo: los antivirus
// que abren los enlaces por su cuenta no deben poder confirmar por la persona.
export const POST: APIRoute = async ({ request }) => {
  const body = await request.json().catch(() => null);
  const invalido = { ok: false, error: 'El enlace no es válido o ya se usó.' };
  if (!tokenValido(body?.token)) return json(invalido, 400);

  try {
    const snap = await getAdminDb()
      .collection(COLECCION)
      .where('confirmHash', '==', hashToken(body.token))
      .limit(1)
      .get();
    if (snap.empty) return json(invalido, 400);

    const doc = snap.docs[0];
    const ahora = new Date();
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
