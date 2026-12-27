import type { APIRoute } from 'astro';
import { checkRateLimit, rateLimitResponse } from '../../lib/rateLimit';
import { calcularRecetasPresupuesto } from '../../lib/recetasPresupuesto';

const MAX_PERSONAS = 20;
const MIN_PRESUPUESTO = 5_000;
const MAX_PRESUPUESTO = 10_000_000;

function badRequest(detail: string) {
  return new Response(JSON.stringify({ detail }), {
    status: 422,
    headers: { 'Content-Type': 'application/json' },
  });
}

export const GET: APIRoute = async ({ request, url }) => {
  const limit = checkRateLimit(request, {
    prefix: 'api-recetas-presupuesto',
    windowMs: 60_000,
    max: 60,
  });
  if (!limit.allowed) {
    return rateLimitResponse(limit);
  }

  const personas = Number(url.searchParams.get('personas'));
  const presupuesto = Number(url.searchParams.get('presupuesto'));

  if (!Number.isInteger(personas) || personas < 1 || personas > MAX_PERSONAS) {
    return badRequest(`Indica entre 1 y ${MAX_PERSONAS} personas.`);
  }
  if (!Number.isFinite(presupuesto) || presupuesto < MIN_PRESUPUESTO || presupuesto > MAX_PRESUPUESTO) {
    return badRequest('Indica un presupuesto en pesos entre $5.000 y $10.000.000.');
  }

  return new Response(JSON.stringify(calcularRecetasPresupuesto(personas, presupuesto)), {
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'public, max-age=300',
    },
  });
};
