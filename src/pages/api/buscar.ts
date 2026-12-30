import type { APIRoute } from 'astro';
import { findCity } from '../../lib/cities';
import { buscarCorregido } from '../../lib/busquedaCorregida';
import { logSearch } from '../../lib/searchCache';
import { checkRateLimit, rateLimitResponse } from '../../lib/rateLimit';

// Máximo de productos que se piden a cada tienda (VTEX admite hasta 50 por consulta).
const RESULTADOS_POR_TIENDA = 50;

export const GET: APIRoute = async ({ request, url }) => {
  // Limitar a máximo 30 búsquedas por minuto por IP
  const limit = checkRateLimit(request, {
    prefix: 'api-buscar',
    windowMs: 60_000,
    max: 30,
  });
  if (!limit.allowed) {
    return rateLimitResponse(limit);
  }

  const q = url.searchParams.get('q') || '';
  const ciudadParam = url.searchParams.get('ciudad') || 'bogota';
  const query = q.trim().replace(/\s+/g, ' ');

  if (query.length < 2) {
    return new Response(
      JSON.stringify({ detail: 'Escribe al menos 2 caracteres' }),
      {
        status: 422,
        headers: { 'Content-Type': 'application/json' },
      }
    );
  }

  try {
    const city = findCity(ciudadParam);
    const category = url.searchParams.get('modo') === 'categoria';
    // «vivo=1» es el botón «Actualizar precios»: ignora lo guardado.
    const result = await buscarCorregido(query, city, {
      live: url.searchParams.get('vivo') === '1',
      limit: RESULTADOS_POR_TIENDA,
      mode: category ? 'category' : 'search',
      literal: url.searchParams.get('literal') === '1',
    });
    const report = { ...result.report, updated_at: result.updatedAt, correccion: result.correccion };
    // Se anota lo corregido: es lo que conviene guardar de madrugada.
    logSearch(result.correccion?.usada ?? query, city.id, report.offers.length, category ? 'categoria' : 'busqueda', request.headers.get('user-agent'));

    return new Response(JSON.stringify(report), {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'no-store',
      },
    });
  } catch (err: any) {
    return new Response(
      JSON.stringify({ detail: err.message || 'Error al buscar productos' }),
      {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      }
    );
  }
};
