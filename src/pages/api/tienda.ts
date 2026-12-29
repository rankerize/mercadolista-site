import type { APIRoute } from 'astro';
import { RANGOS } from '../../lib/catalogoPlp';
import { checkRateLimit, rateLimitResponse } from '../../lib/rateLimit';
import { ORDENES_TIENDA, paginaTienda } from '../../lib/tiendaPlp';
import { TIENDAS } from '../../lib/tiendas';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });

// Una página de productos de una tienda, ya filtrada y ordenada. Responde como /api/categoria.
export const GET: APIRoute = async ({ request, url }) => {
  const limit = checkRateLimit(request, { prefix: 'api-tienda', windowMs: 60_000, max: 120 });
  if (!limit.allowed) return rateLimitResponse(limit);

  const params = url.searchParams;
  const tienda = TIENDAS.find((t) => t.id === params.get('id'));
  if (!tienda) return json({ detail: 'Tienda desconocida' }, 404);

  const orden = params.get('orden') || '';
  const rango = params.get('precio') || '';
  const pagina = await paginaTienda(tienda.id, {
    seccion: params.get('seccion')?.slice(0, 200) || undefined,
    marcas: params.getAll('marca').slice(0, 50).map((v) => v.slice(0, 120)),
    rango: Object.hasOwn(RANGOS, rango) ? rango : undefined,
    descuento: params.get('descuento') === '1',
    orden: (ORDENES_TIENDA as readonly string[]).includes(orden) ? orden : undefined,
    pagina: Math.min(Math.max(Math.trunc(Number(params.get('pagina'))) || 1, 1), 5000),
  });
  return pagina ? json(pagina) : json({ detail: 'Productos no disponibles' }, 503);
};
