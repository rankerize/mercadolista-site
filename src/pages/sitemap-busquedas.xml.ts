import type { APIRoute } from 'astro';
import { listIndexable } from '../lib/searchCache';

const BASE = 'https://mercadolista.com';

/** Páginas que salen de las búsquedas guardadas y sus presentaciones. */
export const GET: APIRoute = async () => {
  const pages = await listIndexable();
  const urls = new Map<string, string>();
  for (const page of pages) {
    const day = page.refreshed_at.slice(0, 10);
    urls.set(page.slug, day);
    for (const variant of page.variants) urls.set(variant.slug, day);
  }

  const body = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...[...urls].map(
      ([slug, day]) =>
        `  <url><loc>${BASE}/collection/${slug}</loc><lastmod>${day}</lastmod><changefreq>daily</changefreq></url>`,
    ),
    '</urlset>',
    '',
  ].join('\n');

  return new Response(body, {
    headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=3600' },
  });
};
