# SEO de Mercado Lista

Documento de trabajo del responsable de SEO. Aquí está cómo funciona hoy, qué falta y en qué orden hacerlo. Revisado el 28 de diciembre de 2026 sobre la web publicada.

**La lista completa de URL está en [`urls-seo.xlsx`](urls-seo.xlsx)**: título, meta, H1, texto, FAQ, datos estructurados, clics e impresiones de cada una.

## Reglas para quien trabaje el SEO

1. Leer este documento y la hoja «Pendientes» del Excel antes de tocar títulos, metas, FAQ, sitemaps o `robots.txt`.
2. Trabajar sobre `main` actualizado. Otras ramas pueden no tener las colecciones ni `sitemap-busquedas.xml`.
3. Al terminar un pendiente, marcarlo en el Excel y anotarlo en el [historial](#historial).
4. No publicar textos con datos inventados: ni cantidades, ni precios, ni promesas de «tiempo real» si el precio está guardado.
5. No hacer `git push` sin la confirmación de César.

## Estado

| Tipo de página | URL | Título y meta | Texto SEO | FAQ | Datos estructurados |
|---|---|---|---|---|---|
| Categorías | 3.303 | Tienen; 3.089 metas largas | 🟢 Por departamento, 47 guías | 🟢 Por departamento, 4 preguntas | Migas, FAQ y productos si hay ofertas |
| Colecciones | 616 | Tienen; 572 títulos largos | 🟢 Por producto | 🟢 Por producto, 4 preguntas | Migas y FAQ; faltan productos |
| Inicio | 1 | Tiene; meta larga | Propio | No tiene | 🔴 No tiene |

El total del Excel es 3.939 URL. Incluye además los índices, las páginas fijas, las nueve de tienda y una búsqueda de ejemplo.

**Google, del 28 de septiembre al 26 de diciembre:** 152 clics y 43.431 impresiones. 2.247 URL tuvieron al menos una impresión. El sitio empezó a aparecer el 20 de octubre.

## Sitemaps

El índice es `https://mercadolista.com/sitemap.xml`. En Search Console figura como procesado, sin errores; Google lo leyó por última vez el 21 de diciembre.

| Archivo | URL | Cómo se genera | Observación |
|---|---|---|---|
| `sitemap-page.xml` | 16 | Al compilar | Sobra `/perfil`, que es noindex |
| `sitemap-categoria.xml` | 3.299 | Al compilar | Correcto; ya no lleva las categorías antiguas de mercado |
| `sitemap-collection.xml` | 13 | Al compilar | Correcto |
| `sitemap-busquedas.xml` | 612 | El servidor, con lo guardado cada día | Repite 8 de `sitemap-collection.xml` |
| `sitemap-search.xml` | 0 | Al compilar | Vacío a propósito |

Los que se crean al compilar salen de `scripts/generate-sitemap.mjs`. El de búsquedas está en `src/pages/sitemap-busquedas.xml.ts`.

Google no había leído el sitemap desde que se activaron las búsquedas guardadas, el 27 de diciembre. Por eso `/collection/leche` todavía figura como desconocida en Search Console.

## Qué se indexa

| Página | Indexación | Motivo |
|---|---|---|
| Inicio, `/categoria`, `/collection`, `/asistente`, legales | Sí | |
| Categorías | Sí, todas | Aún no hay regla para las que tienen pocos productos |
| Colecciones | Sí, si llegan al mínimo de ofertas | Las fijas siempre se indexan. Regla en [búsquedas guardadas](../funciones/busquedas-guardadas.md) |
| `/search/` | No | Su canonical apunta a la colección equivalente |
| `/perfil` y `/alertas` | No | Son páginas personales |
| `/producto/` | Sí, si hay existencias | No está en los sitemaps ni en el Excel. Ver [página de producto](../funciones/pagina-de-producto.md) |
| `/api/` | Bloqueada en `robots.txt` | No es contenido |

`robots.txt` permite Google y los asistentes de IA. `llms.txt` les describe el sitio.

## Dónde se cambia cada elemento

| Elemento | Categorías | Colecciones |
|---|---|---|
| Título, meta y H1 | `getCollectionSeo` en `src/lib/collectionTaxonomy.ts`; las antiguas, en `src/lib/taxonomy.ts` | `src/pages/collection/[slug].astro` |
| Departamentos (primer nivel) | `src/pages/categoria/[categoria].astro` | No aplica |
| H1 en pantalla | `src/components/PlpView.astro` | El mismo |
| Texto y FAQ | `src/lib/guiasDepartamentos.ts`; qué páginas son de celulares, en `src/lib/paginasCelulares.ts` | `src/lib/guiasColecciones.ts` |
| Datos estructurados | `src/pages/categoria/[...slug].astro` | `src/pages/collection/[slug].astro` |

Un cambio en estas plantillas corrige miles de páginas a la vez. No hace falta editar URL por URL.

## Cómo debe quedar una PLP

| Elemento | Regla |
|---|---|
| Título | Hasta 65 caracteres, único, con el nombre del producto al principio |
| Meta | Entre 70 y 160 caracteres, única |
| H1 | Uno solo, con el nombre de la categoría o el producto. «Precios de» y «en Colombia» van en el título y la meta |
| Texto SEO | Propio de la categoría, con datos reales: precio menor, tiendas y presentaciones |
| FAQ | De 3 a 5 preguntas de esa categoría, visibles y en `FAQPage` |
| Datos estructurados | `BreadcrumbList`, `ItemList` y `FAQPage` |
| Canonical | A sí misma |
| Enlaces | Desde su categoría madre, como mínimo |

Las FAQ sirven al lector y a los asistentes de IA. Google ya no suele mostrarlas desplegadas en resultados de sitios comerciales, así que no hay que esperar ese beneficio.

## Orden de trabajo

El detalle, con archivo y número de páginas, está en la hoja «Pendientes».

1. **Quitar los consejos y la FAQ de celulares** de las categorías que no son de celulares. *Hecho el 28 de diciembre.*
2. **Dejar un solo H1** en las 4.070 PLP. *Hecho el 28 de diciembre.*
3. **Escribir texto y FAQ por departamento.** *Hecho el 28 de diciembre en categorías y colecciones.* Falta escribir texto propio para las páginas con más impresiones.
4. **Acortar títulos y metas** en las plantillas.
5. **Limpiar los sitemaps** y redirigir `www` a la versión sin `www`.
6. **Añadir los datos estructurados** que faltan: inicio y colecciones.
7. **Decidir qué categorías con pocos productos no se indexan.** En la muestra, 10 de 60 tenían menos de 5.

## Páginas para trabajar primero

Ya aparecen cerca de la primera página de Google:

| Página | Clics | Impresiones | Posición |
|---|---|---|---|
| Inicio | 20 | 800 | 8,5 |
| `/collection/leche-polvo` (antes `/categoria/lacteos/leche-en-polvo`) | 0 | 203 | 14,6 |
| `/categoria/…/bebes-reborn` | 4 | 133 | 10,1 |
| `/categoria/…/vino-tinto` | 0 | 96 | 9,8 |
| `/categoria/…/pan-empacado` | 0 | 82 | 7,0 |
| `/categoria/…/pavo-congelado` | 1 | 79 | 8,7 |

`/categoria/ninos-y-jugueteria/juguetes/juguetes-para-bebes` es un caso aparte: 2.875 impresiones en posición 5 y ningún clic. Search Console no muestra las búsquedas; hay que revisarlo antes de sacar conclusiones.

## Cómo se hizo la revisión

- **Lista de URL:** los sitemaps publicados más las páginas con impresiones en Search Console.
- **Páginas fijas y colecciones:** leídas en producción.
- **Categorías:** leídas en una copia local de `main` (`d622b6b`) sin salida a internet, porque cada visita en producción puede consultar en vivo a las tiendas. Se comprobaron 60 al azar en producción y coincidieron todas. Tras los arreglos del 28 de diciembre (`f4ba10f`) se repitió la lectura local y se comprobaron en producción las 612 colecciones y 10 categorías. Las 612 se volvieron a leer en producción al publicar sus textos (`78a6600`).
- **Sin revisar:** velocidad (Core Web Vitals), enlaces desde otros sitios y el estado de indexación URL por URL.

Para repetirla no conviene rastrear las categorías en producción: podría provocar bloqueos de las tiendas.

## Unión de las categorías antiguas de mercado (publicada)

`despensa`, `lacteos`, `frutas`, `carnes`, `cafe`, `aseo` y `cuidado` son de la primera estructura y se cruzan con la nueva. La tabla [union-categorias.xlsx](union-categorias.xlsx) da el destino de cada una.

- **Regla del destino:** si hay una colección base del producto, va a esa (`/categoria/frutas/papa` → `/collection/papa`). Si no, va a su categoría nueva. No se usan colecciones por tamaño porque pueden desaparecer.
- **Colecciones nuevas:** `yogurt-griego`, `salmon`, `chocolate-corona` y `queso-parmesano`. Están en `keyword-collections.json` y consultan en vivo, como los iPhone.
- **Cómo quedó:** 161 redirecciones 301 (las 156 de la tabla y 5 rutas de café y pan que no estaban en el sitemap) en `src/data/categorias-antiguas.json`. Salen del sitemap y los enlaces internos van directo al destino. **No borrar `src/lib/taxonomy.ts` ni `src/lib/catalog.ts`:** los usan las alertas y el buscador.
- **Queda aparte:** algunas colecciones y categorías nuevas también tratan el mismo producto (`/collection/arroz` y `…/arroz-legumbres-y-semillas/arroz`).

## Historial

| Fecha | Qué se hizo |
|---|---|
| 2026-12-28 | Primera revisión completa. Se crean este documento y el Excel. Sin cambios en la web. |
| 2026-12-28 | Publicado en `main` (`f4ba10f`): la guía y la FAQ de celulares quedan en 16 páginas de telefonía y cada PLP tiene un solo H1. Cierra los pendientes 1, 2 y 4. |
| 2026-12-28 | Publicado en `main` (`6880472`): 47 guías con texto, consejos y preguntas propias para las 3.458 categorías. Reemplazan el texto general y el de celulares, que tenían cifras sin respaldo y prometían «tiempo real». |
| 2026-12-28 | Publicado en `main` (`78a6600`): texto y cuatro preguntas en las 612 colecciones; 573 llevan precios reales con ciudad y día. Cierra el pendiente 5. |
| 2026-12-29 | Publicado en `main` (`5a877ec`): los H1 de categorías y colecciones llevan solo el nombre, sin «Precios de» ni «en Colombia», a petición de César. Títulos y metas no cambian. |
| 2026-12-29 | Observado: las colecciones por tamaño cambian con la actualización diaria. Desde el 28 de diciembre, 19 salieron del sitemap y entraron 29; `queso-100-g` ya da 404. El Excel conserva la lista del día 28. César decidió dejarlas así: las que desaparecen dan 404 y no se redirigen. |
| 2026-12-29 | Publicado en `main` (`d5ddd3e`): `/tiendas` y una página por cada una de las 9 tiendas, con datos del día, texto y preguntas propias, sitemap y enlace en el menú. |
| 2026-12-29 | Propuesta, sin cambios en la web: unir las 156 páginas de los 7 departamentos antiguos de mercado con la estructura nueva. Tabla en [union-categorias.xlsx](union-categorias.xlsx), pendiente de que César la apruebe. |
| 2026-12-29 | Publicado en `main` (`b148a25`): unión de las categorías antiguas de mercado. Las 161 redirecciones y sus 77 destinos se comprobaron en la web. El Excel ya no lleva las 156 páginas unidas; sus visitas anteriores quedan en `union-categorias.xlsx`. |
| 2026-12-29 | Listo, sin publicar: «Gasfitería» pasa a «Plomería» (49 páginas, con su ruta) y las 3 páginas de freidora de aire de Tecnología llevan a Electrohogar. Todas con 301. |
