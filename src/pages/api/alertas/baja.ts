import type { APIRoute } from 'astro';
import { getAdminDb } from '../../../lib/firebaseAdmin';
import { COLECCION, tokenValido } from '../../../lib/alertas';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

// Baja: borra el documento completo, así no queda guardado el correo.
// Lo llama el botón de /alertas?baja=… (ver la nota de confirmar.ts).
export const POST: APIRoute = async ({ request }) => {
  const body = await request.json().catch(() => null);
  if (!tokenValido(body?.token)) return json({ ok: false, error: 'El enlace no es válido.' }, 400);

  try {
    const snap = await getAdminDb().collection(COLECCION).where('tokenBaja', '==', body.token).limit(1).get();
    // Sin documento ya estaba de baja: para la persona el resultado es el mismo.
    if (!snap.empty) await snap.docs[0].ref.delete();
    return json({ ok: true, mensaje: 'Te dimos de baja y borramos tu correo. No recibirás más alertas.' });
  } catch (error) {
    console.error('[alertas] baja fallida', error instanceof Error ? error.message : error);
    return json({ ok: false, error: 'No pudimos darte de baja. Intenta de nuevo en unos minutos.' }, 500);
  }
};
