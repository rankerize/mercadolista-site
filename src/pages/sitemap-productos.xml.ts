import type { APIRoute } from 'astro';
import { urlsProductos } from '../lib/sitemapProductos';

/** Productos que se pueden comparar entre cadenas. Sin lastmod: no guardamos cuándo cambió cada precio. */
export const GET: APIRoute = async () => {
  let urls: string[] | null;
  try {
    urls = await urlsProductos();
  } catch (err) {
    console.error('sitemap-productos:', err instanceof Error ? err.message : err);
    // Con un 503 los buscadores conservan lo que ya leyeron y vuelven después.
    return new Response('El catálogo no está disponible', { status: 503, headers: { 'Retry-After': '600' } });
  }
  if (!urls) return new Response('El catálogo está apagado', { status: 404 });

  // Las direcciones solo llevan letras sin tilde, números y guiones: no hay nada que escapar.
  const body = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urls.map((url) => `  <url><loc>${url}</loc></url>`),
    '</urlset>',
    '',
  ].join('\n');
  return new Response(body, {
    headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=3600' },
  });
};
