# SEO, medición, anuncios y páginas legales

**Estado:** publicado, con un asunto por corregir

> El plan de SEO y el estado de cada URL están en [`docs/seo/SEO.md`](../seo/SEO.md).

## Sitemaps

`npm run build` ejecuta `scripts/generate-sitemap.mjs` y crea un índice en `/sitemap.xml`:

| Archivo | Contenido |
|---|---|
| `sitemap-page.xml` | Páginas fijas |
| `sitemap-categoria.xml` | Categorías |
| `sitemap-collection.xml` | Colecciones fijas |
| `sitemap-search.xml` | Vacío a propósito: `/search/` no se indexa |
| `sitemap-busquedas.xml` | Lo genera el servidor con las [búsquedas guardadas](busquedas-guardadas.md); 612 páginas el 28 de diciembre |
| `sitemap-productos.xml` | Lo genera el servidor con el [catálogo](../CATALOGO_PROPIO.md): productos que venden dos o más cadenas; 13.983 el 29 de diciembre |

**`sitemap-productos.xml`** (`src/lib/sitemapProductos.ts` y `public.catalogo_sitemap` en `scripts/catalogo/plp.sql`):

- Éxito y Carulla cuentan como una sola cadena: son del mismo grupo y casi siempre tienen el mismo precio.
- Son cerca de 14.000 a propósito: las páginas de producto aceptan 10 nuevas por minuto de los robots, unas 14.400 al día.
- La lista se calcula cada noche al rehacer la vitrina y queda en `catalogo.sitemap`. Si tiene más de 3 días, la función la devuelve vacía.
- La web la guarda 6 horas en memoria. Con el catálogo apagado responde 404; si la base falla, la última lista o 503.
- No lleva `lastmod`, porque no se guarda cuándo cambió cada precio.
- Antes de publicarlo hay que instalar la función: aplicar `plp.sql` en Supabase y después `verificar.sql`.

Las [páginas 2, 3, 4… de las categorías](categorias.md#páginas-2-3-4) no van en ningún sitemap: Google llega por los enlaces del paginador.

`public/robots.txt` bloquea `/api/` y permite buscadores y asistentes de IA. `/llms.txt` (`src/data/llms.txt` y las fichas de tiendas) describe el sitio para ellos.

## Medición y anuncios

- Google Analytics 4: `src/components/GoogleAnalytics.astro`.
- Google AdSense: `src/components/GoogleAdSense.astro`. César confirmó el 2026-12-29 que su cuenta es `ca-pub-4690263255376670`. La metaetiqueta que verifica el sitio sale en todas las páginas, sin esperar el permiso de cookies. `public/ads.txt` autoriza esa misma cuenta; si se suma otra red de anuncios, va en una línea nueva.
- Las vistas de confirmación y baja de alertas no los cargan, para no exponer el enlace privado.

## Páginas legales

- Privacidad: `src/pages/privacidad.astro`.
- Términos: `src/pages/terminos.astro`.
- Aviso de cookies: `public/cookies.js`.

## Permiso de cookies

| Elección | Qué pasa |
|---|---|
| Ninguna todavía | Sale el aviso y Google no carga |
| «Aceptar todas» | Cargan Analytics y AdSense, también en las próximas visitas |
| «Solo necesarias» | Google no carga y se borran las cookies que haya dejado en el sitio |

En `/privacidad` hay un botón para cambiar la elección. El aviso lo incluye `GoogleAnalytics.astro`, así que una página nueva con Analytics lo trae.

Para añadir otro código que necesite permiso, márcalo con `is:inline type="text/plain" data-consent`.

**Efecto en la medición:** Analytics solo cuenta a quien acepta. Las visitas bajarán en el informe aunque el tráfico sea el mismo.

**Prueba:** `tests/cookies.test.ts`.
