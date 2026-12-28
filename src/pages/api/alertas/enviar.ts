import type { APIRoute } from 'astro';
import { TAX } from '../../../lib/taxonomy';
import { findCity } from '../../../lib/cities';
import { getResults } from '../../../lib/searchCache';
import { getAdminDb } from '../../../lib/firebaseAdmin';
import { MAX_POR_LOTE, enviarLote, siteUrl, type CorreoSaliente } from '../../../lib/email';
import {
  COLECCION,
  armarCorreoOfertas,
  tokensIguales,
} from '../../../lib/alertas';
import { consultaDe, seleccionarOfertas, type Oferta } from '../../../lib/alertasOfertas';

// Envío diario. Lo llama una tarea programada, después del guardado de las 4 a. m.:
//   curl -X POST -H 'Content-Type: application/json' -H "Authorization: Bearer $CRON_SECRET" …/api/alertas/enviar
// Sin Content-Type, Astro rechaza la petición con 403 (protección contra formularios de otros sitios).
const HORAS_MINIMAS_ENTRE_ENVIOS = 20;
const CIUDAD = 'bogota';
const CATEGORIAS_A_LA_VEZ = 4;

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

// Usa el guardado de la madrugada; solo consulta las tiendas si no lo hay.
async function buscarOfertas(categoria: string): Promise<Oferta[]> {
  try {
    const { report } = await getResults(consultaDe(categoria), findCity(CIUDAD), { mode: 'category' });
    return report.offers as Oferta[];
  } catch (error) {
    console.error('[alertas] búsqueda fallida', categoria, error instanceof Error ? error.message : error);
    return [];
  }
}

export const POST: APIRoute = async ({ request }) => {
  const secreto = process.env.CRON_SECRET;
  if (!secreto) return json({ ok: false, error: 'CRON_SECRET no está configurado' }, 503);
  if (!tokensIguales(request.headers.get('authorization') || '', `Bearer ${secreto}`)) {
    return json({ ok: false, error: 'No autorizado' }, 401);
  }

  try {
    const site = siteUrl();
    const snap = await getAdminDb().collection(COLECCION).where('estado', '==', 'activa').get();
    const limiteEnvio = Date.now() - HORAS_MINIMAS_ENTRE_ENVIOS * 3_600_000;
    const destinatarios = snap.docs.filter((d) => {
      const ultimo = d.get('lastSentAt');
      return !ultimo || ultimo.toMillis() < limiteEnvio;
    });

    // Cada categoría se consulta una sola vez aunque la pidan muchos suscriptores.
    const deTax = (d: (typeof destinatarios)[number]) => (d.get('categorias') as string[]).filter((c) => TAX[c]);
    const categorias = [...new Set(destinatarios.flatMap(deTax))];
    const ofertas = new Map<string, Oferta[]>();
    for (let i = 0; i < categorias.length; i += CATEGORIAS_A_LA_VEZ) {
      const grupo = categorias.slice(i, i + CATEGORIAS_A_LA_VEZ);
      const resultados = await Promise.all(grupo.map(buscarOfertas));
      grupo.forEach((c, j) => ofertas.set(c, resultados[j]));
    }

    const pendientes = destinatarios.flatMap((doc) => {
      const secciones = deTax(doc).map((c) => ({
        titulo: TAX[c].nombre,
        ofertas: seleccionarOfertas(c, ofertas.get(c) ?? [], doc.get('precioMax') ?? null),
      }));
      if (secciones.every((s) => s.ofertas.length === 0)) return [];
      const urlBaja = `${site}/alertas?baja=${doc.get('tokenBaja')}`;
      const correo: CorreoSaliente = {
        to: doc.get('email'),
        ...armarCorreoOfertas(secciones, urlBaja, site),
        headers: { 'List-Unsubscribe': `<${urlBaja}>` },
      };
      return [{ ref: doc.ref, correo }];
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
        console.error('[alertas] lote fallido', error instanceof Error ? error.message : error);
        continue;
      }
      const lastSentAt = new Date();
      const marcados = await Promise.allSettled(lote.map((p) => p.ref.update({ lastSentAt })));
      const sinMarcar = marcados.filter((m) => m.status === 'rejected').length;
      if (sinMarcar) console.error(`[alertas] ${sinMarcar} correos enviados quedaron sin marcar`);
    }

    return json(
      {
        ok: errores === 0,
        suscriptoresActivos: snap.size,
        elegiblesHoy: destinatarios.length,
        categoriasBuscadas: categorias.length,
        enviados,
        sinOfertas: destinatarios.length - pendientes.length,
        errores,
      },
      errores ? 502 : 200
    );
  } catch (error) {
    console.error('[alertas] envío fallido', error instanceof Error ? error.message : error);
    return json({ ok: false, error: 'No se pudo completar el envío' }, 500);
  }
};
