import type { APIRoute } from 'astro';
import { ORDENES, RANGOS, paginaCatalogo } from '../../lib/catalogoPlp';
import { findCity } from '../../lib/cities';
import { getCollectionNode } from '../../lib/collectionTaxonomy';
import { checkRateLimit, rateLimitResponse } from '../../lib/rateLimit';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });

// Una página de productos de una categoría, ya filtrada y ordenada. Cada filtro es una petición.
export const GET: APIRoute = async ({ request, url }) => {
  const limit = checkRateLimit(request, { prefix: 'api-categoria', windowMs: 60_000, max: 120 });
  if (!limit.allowed) return rateLimitResponse(limit);

  const params = url.searchParams;
  const node = getCollectionNode(params.get('id') || '');
  if (!node) return json({ detail: 'Categoría desconocida' }, 404);

  const lista = (name: string) => params.getAll(name).slice(0, 50).map((v) => v.slice(0, 120));
  const orden = params.get('orden') || '';
  const rango = params.get('precio') || '';
  const pagina = await paginaCatalogo(node, findCity(params.get('ciudad')), {
    tiendas: lista('tienda'),
    marcas: lista('marca'),
    rango: Object.hasOwn(RANGOS, rango) ? rango : undefined,
    descuento: params.get('descuento') === '1',
    orden: (ORDENES as readonly string[]).includes(orden) ? orden : undefined,
    pagina: Math.min(Math.max(Math.trunc(Number(params.get('pagina'))) || 1, 1), 5000),
  });
  return pagina ? json(pagina) : json({ detail: 'Catálogo no disponible' }, 503);
};
