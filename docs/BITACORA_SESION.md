# Bitácora de Sesión — Mercado Lista (Comparador de Precios Colombia)
**Fecha y Hora:** 2026-10-26 21:55
**Responsable:** César Jiménez / Antigravity AI
**Entorno afectado:** Local (Astro Node Standalone), Git y Producción (Hostinger LiteSpeed/Passenger)
**Estado de Git:** Rama `main`, 28/28 pruebas unitarias superadas.

---

## 2026-12-30 — Ofertas y peluditos antes de las categorías

- «Ofertas de la semana» y «Para mis Peluditos» pasan a ir antes de «Explora por categoría».

## 2026-12-30 — «Ofertas de la semana» en el inicio

- Carrusel lento de 10 ofertas antes de «Para mis Peluditos»: la mejor de cada tienda con datos para comparar.
- Sin consultas nuevas a las tiendas. Probado en local antes de publicar.

## 2026-12-30 — «Para mis Peluditos» en el inicio

- Bloque nuevo al final del inicio con mascotas del catálogo propio comparadas entre cadenas (`src/lib/peluditosHome.ts`).
- Carulla y Éxito cuentan como una cadena; se descartan diferencias menores de 5 % o de más del triple.
- Probado en local con una copia de solo lectura de los datos de mascotas del VPS. Sin publicar.

## 1. Objetivos y Tareas Realizadas

En esta jornada se realizaron optimizaciones críticas de UX móvil, monetización, SEO y seguridad:

### A. Rediseño Móvil Estilo App Nativa (Benchmark Falabella)
1. **Header Móvil en 2 Filas (`src/components/Nav.astro`)**:
   - **Fila 1**: Menú hamburguesa (drawer lateral TaxCo), Logo oficial Mercado Lista, acceso rápido a Lista/Carrito con contador en vivo y botón de inicio de sesión Google.
   - **Fila 2**: Barra de búsqueda global fija y de ancho completo (`100%`) con botón de cámara con IA (`📷`) y placeholder interactivo (*"Buscar productos o tiendas..."*).
   - Accesible en todas las páginas (incluyendo categorías, home y páginas profundas) con enrutamiento automático hacia `/search?query=...`.
2. **Huincha de Subcategorías Móvil (`src/components/CategoryHuincha.astro`)**:
   - Transformada en un carrusel táctil horizontal estilo píldoras (*pills*) con `scroll-snap-type: x mandatory`, bordes redondeados (999px) y altura ergonómica (38px).
   - Se ocultaron las flechas y textos de cabecera en pantallas `< 640px` para evitar desbordes y dar máxima densidad de contenido.
   - Centrado simétrico en escritorio cuando las opciones no desbordan.
3. **PLP (Product Listing Page) Móvil de Alto Rendimiento (`src/components/PlpView.astro`)**:
   - Cabecera compacta con `h1` de categoría y contador de ofertas en tiempo real (`+X ofertas`).
   - Barra de chips táctiles horizontales: `[ ≓ Filtros (N) ]`, selector rápido de ciudad (`[ 📍 Bogotá ▾ ]`) y selector de ordenamiento (`[ ⚡ Más baratos ▾ ]`).
   - Grilla de 2 columnas borde a borde (*edge-to-edge*) con imágenes contenidas de 135px, etiqueta de marca en gris neutro, precio visible con tipografía optimizada, botón directo `Ver Oferta ↗` y botón flotante FAB `+` sobre cada miniatura para añadir a la lista de compras sin salir del flujo.
4. **Unificación de Vistas de Categorías (`src/pages/categoria/[categoria].astro`)**:
   - Se refactorizó la plantilla para utilizar el componente unificado `PlpView` y el modal `AddToListModal`, brindando idéntica experiencia visual tanto a nivel L1 (departamentos) como en subcategorías TaxCo profundas.
5. **Limpieza del Hero en Pantallas Móviles (`src/pages/index.astro`, `src/styles/styles.css`)**:
   - Se eliminó el asset desalineado `/logo-canasta.png` que generaba colisión visual con el título principal.
   - Se ocultó el bloque decorativo en pantallas móviles (`@media (max-width: 720px) { header.top.hero { display: none; } }`) para permitir que la barra de búsqueda y las categorías queden visibles inmediatamente sobre el primer pliegue (*above the fold*).

### B. Monetización con Google AdSense
- Inserción del script oficial de Google AdSense (`ca-pub-6904674747192415`) en el `<head>` global para habilitar anuncios automáticos y bloques patrocinados sin degradar el rendimiento Core Web Vitals.

### C. Landing Page y SEO Black Friday 2026
- Creación de la página oficial de Black Friday (`src/pages/page/black-friday.astro` y alias `src/pages/black-friday.astro`) con datos estructurados JSON-LD (`SaleEvent` y `FAQPage`), directorio de tiendas colombianas con descuentos, carrusel de ofertas y actualización del sitemap XML.

### D. Seguridad de Secretos y Control de Despliegue
- Corrección de inyección estática de Vite que exponía `GEMINI_API_KEY` en los bundles SSR generados en `dist/`. Se migró a resolución estrictamente en tiempo de ejecución vía `process.env`.
- Resolución del bloqueo de red en entorno sandbox para habilitar el scraping de supermercados en tiempo real.

---

## 2. Archivos y Rutas Modificados

### Creados
- `docs/BITACORA_SESION.md`: Documento oficial de trazabilidad de la jornada.
- `docs/BITACORA_DE_ERRORES.md`: Registro post-mortem de incidentes técnicos y soluciones.
- `src/pages/page/black-friday.astro`: Landing page de alta conversión para Black Friday.
- `src/pages/black-friday.astro`: Redirección y acceso directo a la landing.

### Modificados
- `src/components/Nav.astro`: Implementación del header móvil en 2 filas y script de AdSense.
- `src/components/CategoryHuincha.astro`: Estilo de huincha móvil en pills táctiles y centrado simétrico.
- `src/components/PlpView.astro`: Toolbar de filtros móvil, chips de ciudad/orden, grilla 2 columnas y FAB de adición a lista.
- `src/pages/categoria/[categoria].astro`: Unificación de renderizado con `PlpView`.
- `src/pages/index.astro`: Limpieza de imagen obsoleta del hero.
- `src/styles/styles.css`: Reglas de responsividad móvil, visualización del navbar y ocultamiento del hero.
- `src/pages/api/asistente.ts`: Migración de API key a `process.env.GEMINI_API_KEY`.
- `src/pages/api/buscar-barcode.ts`: Migración de API key a `process.env.GEMINI_API_KEY`.
- `src/pages/api/identificar-imagen.ts`: Migración de API key a `process.env.GEMINI_API_KEY`.
- `public/sitemap.xml` & `scripts/generate-sitemap.mjs`: Inclusión de `/black-friday`.

---

## 3. 🔴 Zonas e Invariantes Protegidas (LO QUE NO SE TOCÓ)

- **Integración con Firebase (`src/lib/firebase.ts`, `src/lib/firebaseAuth.ts`)**: No se modificaron las credenciales del proyecto `mercadologo`, las reglas de Firestore (`firestore.rules`), ni los mecanismos de sincronización en caliente de listas de compras.
- **Taxonomía TaxCo (`src/lib/taxonomy.ts`, `src/lib/slugs.ts`)**: Se mantuvieron intactos los 3,266 nodos del árbol de categorías de supermercados y tiendas departamentales.
- **Lógica de Conexión y Parsing de Supermercados (`src/lib/providers/`)**: Los scrapers de VTEX, Algolia, Falabella, Olímpica, Jumbo, Alkosto y Éxito operan bajo sus contratos vigentes sin alteraciones.
- **Despliegue Hostinger LiteSpeed (`server.cjs`, `astro.config.mjs`)**: Configuración CommonJS para Phusion Passenger y puerto de desarrollo `3001` intactos.

---

## 4. Estado de Git y Despliegue

- **Rama:** `main`
- **Commits relevantes de la jornada:**
  - `e9cd2a5`: `style(categoria): centrar simetricamente la huincha de subcategorias y ocultar flechas cuando no hay desbordamiento`
  - `f8666c9`: `feat(monetizacion): agregar codigo de Google AdSense en head de todas las paginas y optimizar componentes plp`
  - `87241c8`: `feat(seo): landing page Black Friday 2026 con SaleEvent y FAQ Schema, carrusel y directorio de tiendas`
- **Auditoría de Secretos:** Verificado con búsqueda regex que ninguna variable sensible (`GEMINI_API_KEY`, tokens privados) exista en `dist/` ni en archivos versionados.
- **Regla Multi-Agente:** Pendiente confirmación del usuario antes de ejecutar `git push origin main`.

---

## 5. Tareas Pendientes y Próximos Pasos

1. Ejecutar pruebas visuales en dispositivos físicos reales (iOS Safari y Android Chrome) en la URL de producción.
2. Afinar el sticky header en móvil para ocultar la fila de búsqueda suavemente al hacer scroll hacia abajo y mostrarla al hacer scroll hacia arriba (scroll direction detector).
3. Evaluar la adición de lazy-loading de imágenes en la grilla PLP para maximizar el puntaje en Google PageSpeed Insights.
4. Monitorear impresiones de Google AdSense tras la indexación de las nuevas páginas.

---

## 2026-12-28 — Home nuevo publicado y documentación por función

**Entorno:** local, Git y producción. Cubre el trabajo del 27 y 28 de diciembre en esta sesión. Entre el 26 de octubre y el 27 de diciembre no hubo entradas; ese trabajo solo consta en `git log`.

### Objetivos cumplidos

- **Home nuevo**, publicado y comprobado en línea: comparación por código de barras, básicos del mercado, iPhone 18, seis categorías y destacados de nueve tiendas.
- **Renovación diaria de precios**: el 28 de diciembre el home ya mostraba la fecha de ese día.
- **Permiso de cookies**: Analytics y AdSense cargan solo con «Aceptar todas» (ERR-014).
- **Menú superior** sin «Asistente», que pasó al menú lateral, y fotos del home que se renuevan solas.
- **Documentación**: un documento por función, cuatro técnicos, un índice y la bitácora de aciertos.

### Archivos modificados

- Home: `src/pages/index.astro`, `src/components/Home*.astro`, `src/lib/*Home.ts`, `src/lib/homePrecios.ts`, `src/lib/copiaDiaria.ts`, `src/data/home-*.json`, `scripts/build-home-precios.ts` y sus pruebas.
- Cookies y menú: `public/cookies.js`, `src/components/GoogleAnalytics.astro`, `src/components/GoogleAdSense.astro`, `src/components/Nav.astro`, `src/pages/privacidad.astro`, `src/data/home-productos.json`. Se eliminó `CookieBanner.astro`.
- Documentación: `docs/README.md`, `docs/funciones/`, `docs/tecnica/`, las tres bitácoras, `README.md` y `AGENTS.md`.

### Zonas protegidas

No se tocaron cuentas, listas de usuarios, reglas de Firestore, claves, el VPS ni Supabase.

### Estado del repositorio

- Rama: `feat/sinonimos-categorias`. Commits del home: `bc5f209`, `a1aa547` y `c2e2198`, publicados en `main` con la unión `eecc52d`.
- La documentación, las cookies y el ajuste del menú se publicaron juntos el 28 de diciembre, con el visto bueno de César.
- A la rama le faltan los cambios posteriores de `main` (alertas, búsquedas guardadas y catálogo). Los documentos describen `main`.
- Siguen sin commit archivos de otras sesiones (recetas y asistente). No se tocaron.

### Trabajo de otras sesiones en esos días

Búsquedas guardadas (`54ce5c5`), alertas por correo (`66a9609`), «Avísame si baja» (`7420cc2`) y catálogo propio en Supabase, aún apagado para la web (`3b47365`).

### Errores y fricciones

De ERR-009 a ERR-017 en `BITACORA_DE_ERRORES.md`. ERR-005 a ERR-008 son anteriores y se registraron ahora a partir del historial.

### Pendientes, por prioridad

1. **César:** poner `GEMINI_API_KEY` en Hostinger (ERR-013).
2. **César:** cambiar la clave de Resend (ERR-015).
3. **César:** confirmar el código de AdSense y guardar por escrito los permisos de las tiendas, incluidas las fotos.
4. **Desarrollo:** actualizar los precios de las recetas con presupuesto, que son del 30 de noviembre.
5. **César:** decidir qué hacer con la página de Black Friday.
6. **Sin probar:** inicio de sesión con Google y cotización de una lista completa.

---

## 2026-12-28 (noche) — Página de producto publicada

### Objetivos cumplidos

- Página de producto en `/producto/…`: fotos, precio más bajo, precio en cada tienda, lista, aviso si baja, ciudad, características y opciones parecidas.
- Galería con las miniaturas debajo y fotos que se arrastran, a pedido de César.
- Enlaces a la página desde el home, las categorías y la búsqueda.
- Schema `Product` con la oferta de cada tienda.
- Comprobado: 212 pruebas, compilación y 11 direcciones en línea.

### Decisiones

- **Indexación:** César decidió dejar abiertos a Google todos los productos con precio, también los de una sola tienda.
- **Opiniones:** no se copian las de las tiendas. Si se hacen, serán propias, de usuarios con sesión.

### Archivos modificados

Nuevos: `src/pages/producto/[slug].astro`, `src/lib/producto.ts`, `src/lib/enlaceProducto.ts`, `tests/producto.test.ts` y `docs/funciones/pagina-de-producto.md`. También cambiaron las tarjetas del home, `PlpView.astro` y los datos `src/data/home-*.json`.

### Zonas protegidas

No se tocaron cuentas, listas de usuarios, reglas de Firestore, claves, el VPS ni Supabase.

### Estado del repositorio

- Commit `89f0500`, de la rama `feat/pagina-producto`, publicado en `main` con el visto bueno de César.
- La carpeta principal sigue en `feat/sinonimos-categorias`, con archivos sin commit de otras sesiones. No se tocaron.

### Errores y fricciones

ERR-018 y ERR-019 en `BITACORA_DE_ERRORES.md`. Aciertos: OK-009 y OK-010.

### Pendientes, por prioridad

1. **Desarrollo, cuando César lo pida:** rediseñar las categorías. Una tarjeta por producto, orden por relevancia, fotos reales, y quitar «Despacho express» y las cantidades inventadas.
2. **SEO:** revisar en Search Console, en unas semanas, cuántos productos se indexan y si las categorías mantienen sus visitas.
3. **Sin probar:** arrastrar las fotos con el dedo en un teléfono real y pasar el schema por el validador de Google.
4. Siguen abiertos los pendientes de la entrada anterior.

---

## 2026-12-29 — Catálogo propio encendido y páginas abiertas a Google

**Entorno:** local, Git, VPS, Supabase y producción. Cubre el trabajo de esta sesión del 27 al 29 de diciembre sobre el catálogo y las categorías.

### Objetivos cumplidos

- **Búsqueda de las categorías** corregida: 639 buscan solo su nombre (`03b92f3`).
- **Catálogo propio** en Supabase, con Éxito, Carulla, Jumbo y Olímpica y precios de Bogotá. Encendido el 29 de diciembre: César agregó la variable `CATALOGO` en Hostinger.
- **Copia diaria** a la 1:30 a. m. en el VPS. La primera automática, el 29 de diciembre, terminó completa en las cuatro tiendas.
- **Ofertas agotadas** fuera de la web y **sitemap de productos** con 13.983 direcciones (`a92b5b8`).
- **Paginación** con dirección propia y enlaces para Google en las categorías (`00dfdd6`).
- Comprobado: 252 pruebas con Astro 7, compilación, 12 páginas en línea antes y después de publicar, y la navegación en el navegador.

### Decisiones

- César informó que habló con las tiendas y pidió continuar con las copias completas.
- El catálogo se encendió tras una noche completa, y no tres, porque apagarlo es rápido.
- Google recibe hasta 50 páginas por categoría. En el sitemap de productos, Éxito y Carulla cuentan como una sola cadena.

### Archivos, tablas y servidores modificados

- Web: `src/lib/catalogoPlp.ts`, `src/lib/paginacion.ts`, `src/lib/sitemapProductos.ts`, `src/lib/verdictCard.ts`, `src/components/PlpView.astro`, `src/pages/categoria/`, `src/pages/api/categoria.ts`, `src/pages/sitemap-productos.xml.ts` y sus pruebas.
- Copia y categorías: `scripts/catalogo/` y `taxonomia/mapeo-*-taxco.csv`.
- Supabase: esquema nuevo `catalogo`, cerrado al público, y las funciones `public.catalogo_plp` y `public.catalogo_sitemap`.
- VPS: `/opt/catalogo/` con `catalogo.timer`, y el proceso de `/opt/busquedas/` actualizado.
- Respaldos en el VPS: copia cifrada de Supabase del 28 de diciembre (02:01 UTC), `/opt/busquedas/respaldo-2026-12-27/` y `/opt/catalogo/respaldo-funciones-20261229/`.

### Zonas protegidas

No se tocaron las cuentas, las listas de usuarios, las reglas de Firestore, las otras bases del VPS ni la rama de migración a Supabase. Las cinco tiendas que faltan no se copiaron en esta sesión. Las variables de Hostinger las cambió César.

### Estado del repositorio

- Todo está en `main`. El último commit de código es `00dfdd6`.
- La carpeta principal sigue en `feat/sinonimos-categorias`, atrasada frente a `main`, con archivos sin commit de otras sesiones y Astro 5 instalado. No se tocó.
- `feat/catalogo-tiendas` (D1, Easy, Alkosto, Ktronix y Falabella) es de otra sesión, no tiene commit y toca varios de estos archivos. Hay que unirla con cuidado.
- Revisión de claves antes de subir: ninguna.

### Trabajo de otras sesiones en esos días

- Astro 7 y Vitest 4 (`08ff159`, `0f79d34`): cierran dos fallas de la web, y los avisos de npm bajaron de 24 a 10, ninguno crítico según esa sesión. César confirmó allá que el inicio de sesión con Google funciona.
- Textos, preguntas y H1 de categorías y colecciones (`6880472`, `78a6600`, `5a877ec`), y recuadro de precio (`f7f9d58`).

### Errores y fricciones

De ERR-021 a ERR-032 en `BITACORA_DE_ERRORES.md`. Siguen abiertos ERR-013, ERR-015, ERR-029, ERR-030 y ERR-031. Aciertos: de OK-011 a OK-015.

### Pendientes, por prioridad

1. **Desarrollo:** revisar la copia del 30 de diciembre, la primera con el catálogo encendido y Astro 7, y la carga del VPS.
2. ~~Dejar calculado el sitemap de productos cada noche (ERR-031).~~ Hecho el mismo 29 de diciembre.
3. **César:** enviar `https://mercadolista.com/sitemap.xml` en Search Console.
4. **Desarrollo:** arreglar el botón «Ingresar» (ERR-029) y las etiquetas de los filtros (ERR-030).
5. **César:** cambiar la clave de Resend (ERR-015) y poner `GEMINI_API_KEY` en Hostinger (ERR-013).
6. **César:** guardar por escrito los permisos de las tiendas, sobre todo el de Olímpica.
7. **Desarrollo, cuando César lo pida:** avisar por correo si falla la copia, bajar el tiempo de las categorías y sumar las cinco tiendas que faltan, después de leer sus términos.
8. **SEO:** en unas semanas, ver en Search Console cuántas páginas nuevas leyó Google y si conviene mover el tope de 50.

---

## 2026-12-29 (tarde) — Rediseño del inicio, distintivos de tienda y fondo claro

### Objetivos cumplidos

- **Distintivos de tienda:** inicial con los colores de cada marca (`src/lib/sellosTienda.ts`), en el inicio y en la página de producto. No son los logos oficiales: falta el permiso por escrito.
- **Inicio más limpio:** una escala de letra de cinco tamaños, menos negritas, el precio más bajo una sola vez por tarjeta y un solo bloque oscuro.
- **Inicio en celular**, según la propuesta de César: un solo buscador, ciudad en el menú, dos pestañas, atajos y el ahorro visible sin bajar.
- **Fondo `#f3f8f5`** en el inicio, las categorías, la búsqueda y la página de producto.
- **Tarjeta completa clicable** en categorías y búsqueda (`f27e07b`, publicada antes).
- **Regla nueva de César:** siempre `git pull` antes de `git push`. Está en `AGENTS.md`.

### Verificación

254 pruebas y compilación correctas. Revisado en tamaño de computador y de celular. No se probó en un teléfono real ni con una sesión de Google abierta (solo se simuló el menú).

### Zonas protegidas

No se tocaron las cuentas, las listas de usuarios, las bases de datos ni las variables de Hostinger.

### Decisiones y pendientes

1. **Decidido por César:** el inicio sigue renovando precios cada 24 horas. Puede mostrar un precio distinto al de la página de producto, que consulta en el momento.
2. **Desarrollo, cuando César lo pida:** rediseñar las tarjetas de categorías (un producto por tarjeta, orden por relevancia, quitar «Despacho express»).
3. Siguen abiertos los pendientes de la entrada anterior.

### Añadido el mismo día: ciudad única para todo el sitio

- Ventana para elegir la ciudad en la primera visita (solo se abre sola en el inicio) y botón de ciudad en el menú. Detalle en `docs/funciones/home.md`.
- **Error corregido:** el inicio guardaba la ciudad como `comparador-ciudad` y las categorías como `mercadolista_city`, así que no la compartían. Regla: leerla y escribirla solo con `src/scripts/ciudad.ts`.
- **Precios del inicio por ciudad:** Medellín, Cali y Barranquilla ya tienen los suyos; las otras ocho ven los de Bogotá, con aviso. Carulla no devolvió destacados en Medellín ni en Cali.
- **Un solo pie de página** verde oscuro para todo el sitio, con enlace a la página de cada tienda.
- **Trabajo repetido:** dos sesiones hicieron `/tiendas` a la vez. Se conservó la que ya estaba publicada, que compara más productos. Regla: hacer `git fetch` y mirar `main` al empezar una función nueva, no solo al publicar.

### Añadido el mismo día: unión de la rama del catálogo de tiendas

- **Publicado (`1df4a0d`):** conectores de Alkosto, Ktronix y Falabella, ajuste para Easy y mapeos revisados de D1, Easy, Alkosto y Ktronix. Detalle en `docs/CATALOGO_PROPIO.md`.
- **Corregido al unir:** la rama daba por copiadas las nueve tiendas, pero el VPS copia cuatro. `TIENDAS_COPIADAS` queda en cuatro y una prueba compara esa lista con `scripts/catalogo/vps/copiar.sh`. Las otras cinco se buscan en vivo.
- **Verificación:** 279 pruebas, compilación correcta y el mismo reparto de categorías que antes en las cuatro tiendas copiadas. En línea, Televisores muestra ofertas de ocho tiendas. No se ejecutaron las copias de las cinco nuevas ni se tocó el VPS.
- **Pendiente, en orden:** leer los términos de las cinco tiendas, crear el mapeo de Falabella, adaptar los guiones del VPS y medir la base antes de instalar.
- **Sin publicar:** la rama `feat/sinonimos-categorias` tiene el plan de SEO (`docs/seo/SEO.md` y su Excel) y cambios de recetas y asistente. Choca con `main` en `docs/PLAN_CATALOGO_SUPABASE.md`.

---

## 2026-12-29 — Megatiendas en Cartagena

- **Hecho:** Megatiendas (VTEX) se consulta solo con la ciudad Cartagena: buscador, por unidad, lista, categorías y página de producto.
- **No incluido:** inicio, pie de página y `/tiendas` siguen con las nueve tiendas.
- **Pendiente:** actualizar el proceso de búsquedas del VPS para que lo guardado de Cartagena la incluya; guardar por escrito el permiso de la tienda.
- **Revisadas y no conectadas:** PriceSmart (sus términos prohíben recopilar información), Makro (sin acceso autorizado a sus precios) e Ísimo (sin tienda en línea).

---

## 2026-12-29 — PriceSmart

- **Hecho:** PriceSmart se consulta en las 6 ciudades con club: buscador, por unidad, lista, categorías, seguimiento de precios y `/tiendas/pricesmart`.
- **Corregido de paso:** el precio por kilo o litro de «6x200 ml» no multiplicaba el número de empaques, en cualquier tienda.
- **Cambia la decisión anterior:** se había dejado fuera porque sus términos prohíben recopilar información. Se conectó y publicó a pedido, con esa advertencia; falta su permiso por escrito.
- **Pendiente:** actualizar el proceso de búsquedas del VPS; mientras no se haga, lo guardado no la incluye. No está en el catálogo propio (no publica código de barras).
- **Después:** PriceSmart entró también al catálogo propio (5.ª tienda copiada) y se actualizaron en el VPS las búsquedas guardadas y la copia diaria.

---

## 2026-12-29 — Sincronización de `main` y publicación de documentación SEO

- **Hecho:**
  - Se limpiaron worktrees huérfanos (`git worktree prune`), se pasó la carpeta principal a `main` y se sincronizó con `origin/main` (incorporando `b148a25` unión de categorías antiguas, `2a7277b` Megatiendas en Cartagena y `f627635` PriceSmart).
  - Se publicaron en `main` (`a5c628c`) los documentos que seguían sin subir desde `feat/sinonimos-categorias`: `docs/README.md`, `docs/funciones/seo-medicion-y-legal.md`, `docs/seo/SEO.md`, `docs/seo/urls-seo.xlsx`, `docs/seo/union-categorias.xlsx` y `docs/diseno/home-propuesta.html`. Se dejó fuera `.claude/launch.json`.
- **Verificación:** 30 archivos / 312 pruebas del repo aprobadas (`npx vitest run --exclude ".claude/**"`) y `npm run build` completado sin errores.
- **Zonas protegidas:** no se modificó código de producción, Firebase, Supabase, sitemaps ni variables de Hostinger.
- **Incidencia anotada:** `ERR-033` en `BITACORA_DE_ERRORES.md` (Vitest recoge pruebas de `.claude/worktrees/`).
- **Pendiente:** siguen abiertos los pendientes técnicos de las entradas anteriores (ERR-013, ERR-015, ERR-029, ERR-030 y actualización del VPS para Megatiendas y PriceSmart).

---

## 2026-12-29 — Tiendas por ciudad en el inicio

- **Hecho:** la fila «En {ciudad} comparamos en», la cantidad de tiendas y el mensaje de búsqueda salen de la ciudad elegida. Antes, en Cartagena faltaba Megatiendas y sobraba PriceSmart.
- **Permisos:** César confirmó que ya hay permiso de todas las tiendas. Esto cierra los pendientes de permisos de las entradas anteriores.
- **Pendiente nuestro, en orden:** incluir Megatiendas y PriceSmart en el proceso diario del VPS; crear la página de Megatiendas con precios de Cartagena; copiar las cinco tiendas que faltan al catálogo (mapeo de Falabella, guiones del VPS y medir la base).
- **Por confirmar:** si el permiso incluye usar los logos oficiales.

---

## 2026-12-29 — Ficha única por tienda

- **Hecho:** los datos de las 11 tiendas, antes repartidos en unos diez archivos, están en `src/lib/fichasTiendas.ts`. De ahí salen buscador, inicio, pie, `/tiendas`, colores, sitemap, `/llms.txt`, términos y privacidad. Guía: `docs/tecnica/agregar-una-tienda.md`.
- **Estreno:** página de Megatiendas con precios de Cartagena, leídos una vez al día.
- **Cambios que se ven:** las etiquetas de tienda en las categorías y los puntos de color de los resultados usan ahora los mismos colores del distintivo.
- **Pendiente:** actualizar el proceso diario del VPS para guardar Megatiendas y PriceSmart.

---

## 2026-12-29 — Ampliación masiva de tiendas VTEX (regionales, droguerías y hogar)

- **Hecho:**
  - **Megatiendas** ampliada a `cartagena`, `barranquilla` y `santa-marta` (regiones VTEX verificadas en vivo).
  - **Supermercados regionales VTEX:** Euro Supermercados (`medellin`), Mercacentro (`ibague`, `bogota`) y Mercaldas (`manizales`, `pereira`).
  - **Droguerías y salud VTEX (`kind: 'drogueria'`):** La Rebaja (nacional), Locatel (nacional) y Droguerías Colsubsidio (7 ciudades verificadas). No entran en búsquedas exclusivas de alimentos/mercado ni en listas de mercado.
  - **Hogar, departamentos, tecnología y electrodomésticos VTEX:** Pepe Ganga, Home Sentry, Panamericana, Tugó y Haceb (nacionales).
  - **Conector VTEX (`vtex.ts`, `producto.ts`, `homePrecios.ts`):** soporte `regional: false` mediante `vtexHeaders()` para tiendas VTEX de catálogo único sin vendedores regionales, manteniendo la exigencia de región en las tiendas regionalizadas (`ERR-012`).
  - **Inicio protegido (`tiendasHome.ts`):** `VTEX` queda acotado a las 6 VTEX del inicio para no romper las vitrinas ni el compilador diario del home, mientras `vtexEn(cityId)` incluye todas las tiendas de la ciudad.
  - **Páginas de tienda, sellos y sitemap:** sellos de color para todas las nuevas tiendas y páginas `/tiendas/{id}` + sitemap para las 9 nuevas que atienden Bogotá.
- **Pendiente:** actualizar el proceso de búsquedas del VPS (`npm run build:busquedas`) cuando se publique en `main` para que las páginas guardadas incluyan las tiendas nuevas.

---

## 2026-12-29 — Ampliación multi-agente de conectores no-VTEX (9 tiendas adicionales)

- **Hecho (orquestación en paralelo de 7 agentes):**
  - **Alkomprar** (nacional, reutiliza `algolia.ts`, entra también en `/producto/…` vía `algoliaEn`).
  - **Homecenter / Sodimac** (`src/lib/providers/homecenter.ts`, nacional, API JSON con redirecciones de categoría y Tarjeta CMR).
  - **Farmatodo** (`src/lib/providers/farmatodo.ts`, nacional, Algolia con precios reales por ciudad en las 12 ciudades + EAN).
  - **Cruz Verde** (`src/lib/providers/cruzverde.ts`, nacional, OCAPI con 12 zonas de inventario + Club Cruz Verde).
  - **Makro** (`src/lib/providers/makro.ts`, 10 ciudades con precios por tienda vía Instaleap GraphQL + EAN; sin membresía).
  - **Supertiendas Cañaveral** (`src/lib/providers/canaveral.ts`, Cali, Instaleap GraphQL + EAN).
  - **Mercamío** (`src/lib/providers/mercamio.ts`, Cali y Bogotá, API REST Waco + EAN).
  - **La Vaquita** (`src/lib/providers/lavaquita.ts`, Medellín, Magento 2 GraphQL + EAN).
  - **El Súper** (`src/lib/providers/elsuper.ts`, Bucaramanga, Typesense + EAN).
  - Total de tiendas en Colombia: **31 tiendas** (15 supermercados, 5 droguerías, 11 tecnología/hogar/departamentos), con 25 páginas en `/tiendas` (las que atienden Bogotá).
- **Inicio protegido:** `VTEX` y `ALGOLIA` en `src/lib/tiendasHome.ts` mantienen únicamente las tiendas fijas del home.
- **Pendiente:** actualizar el proceso diario de búsquedas del VPS (`npm run build:busquedas`) tras el despliegue.

---

## 2026-12-29 — Las 20 tiendas nuevas, en la ficha única

- **Hecho:** las 20 tiendas de las dos entradas anteriores pasaron a `src/lib/fichasTiendas.ts`, con texto, color y ciudades. Son 31 y todas tienen página, también las que no venden en Bogotá.
- **Corregido:** Cañaveral traía 8 productos aunque se pidieran más; el buscador le pasaba la cantidad en el lugar de la ciudad.
- **Clase nueva:** `drogueria`, con su propia muestra diaria y su grupo en `/llms.txt`.
- **Comprobado:** cada tienda nueva devolvió entre 75 y 330 productos en su muestra.
- **Proceso diario del VPS:** actualizado el 2026-12-29 con las 31 tiendas. Pasada completa: 593 páginas en 521 s, 21 MB. Respaldo del programa y de los datos en `/opt/busquedas/respaldo-2026-12-29`.
- **Tope por búsqueda:** de 600 a 1000 ofertas (`MAX_STORED`), porque «portátil» y otras tres perdían los productos más caros.
- **Poco en lo guardado:** la tienda con menos de 5 productos guardados usa su muestra (Tugó).
- **Decisión de César:** las droguerías entran en aseo, cabello y bebé, y no en alimentos (`src/lib/mercado.ts`).

---

## 2026-12-29 (noche) — El inicio nuevo

- **Páginas de producto:** todos los productos del buscador abren en Mercado Lista, tengan o no código de barras (`6ba65bc`, ERR-034).
- **Portada nueva (`3936409`):** productos en movimiento arriba, título y buscador centrados y tiendas en doble fila. Salió el módulo con un producto y sus tiendas (`HomeDuelo.astro`). Decisión de César: los carruseles no llevan botón de pausa y siempre se mueven; el de productos pasó de 16 a 57.
- **Marca «LG» falsa:** salía en todo lo que decía «pulgadas». Ahora se busca la palabra completa.
- **Ofertas del día (`8ddeb15`):** el carrusel de la portada pasó a ser una franja verde con el porcentaje de rebaja frente a la tienda más cara, desde 5 %. Es la diferencia entre tiendas, no un descuento anunciado por ellas.
- **Precios del inicio, del día en curso (decisión de César, reemplaza las 24 horas exactas):** se renuevan al cambiar el día en Bogotá. Después de publicar, el servidor arranca con la copia del código y tarda alrededor de un minuto en traer la de hoy.
- **Carruseles de categorías (`1320e65`):** 17 departamentos con 157 subcategorías, cada una con foto propia en `public/categorias`, para que no se rompan si la tienda cambia la suya. Las secciones de productos del inicio quedaron en una sola fila. Sin carrusel: motos y audio para carro, porque las tiendas solo devolvieron juguetes.
- **Categorías con pocos productos:** lavaloza, champú de bebé, neveras portátiles, orden de baño y arroceras hallaban casi nada por su nombre largo; ahora buscan con un término corto (`QUERY_OVERRIDES`). Las 157 enlazadas se abrieron en local.
- **Ajustes de César a esos carruseles:** título centrado, sombra debajo de cada tarjeta y avance automático (5 s por tarjeta), con flechas y arrastre. Fuera de la pantalla se detienen.
- **Título del inicio:** «Comparador de precios: encuentra dónde cuesta menos», pedido por César.
- **Archivos:** `HomeOfertas`, `HomeTiendas`, `HomeCategorias` y `Fila` en `src/components/`; `ofertasHome.ts`, `categoriasHome.ts` y `copiaDiaria.ts` en `src/lib/`; `scripts/foto-categoria.mjs`.
- **Lo que no se tocó:** la base de datos, el VPS, las cuentas de usuarios y las listas.
- **Estado:** todo publicado en `main` y revisado en línea en tamaño de computador; el tamaño de celular se revisó en local. Las 483 pruebas pasaban al subir `8288566`.
- **De otras sesiones, esa misma noche:** orden del buscador (`ebbc2e3`) y, de Ramón, precio con tarjeta en el recuadro (`4d5b432`) y cuenta en todas las páginas (`7a170a0`).
- **Categorías, abajo y recortadas:** el módulo medía 4.270 px, casi la mitad del inicio. Arriba queda una fila con las 17 categorías grandes (`HomeDepartamentos`); los carruseles van al final, con 5 a la vista y un botón para los demás, que siguen en el HTML.
- **Ofertas del día en pantallas pequeñas:** título centrado y movimiento automático también en celular, pedido por César. Antes solo se pasaban con el dedo. Las categorías pasan a círculos de 72 px y las tarjetas de producto, de 205 a unos 170 px de ancho, siempre con la siguiente asomada; con ratón se pasan con flechas o arrastrando. «Un mismo mercado, cuatro totales» se compactó para verlo completo en una pantalla.
- **Fotos en las páginas de categoría:** la cinta de subcategorías mostraba emojis; ahora, un producto de adentro. Buscar por parecido de nombre traía productos equivocados, hasta juguetes sexuales en «BB cream»: solo se usa en las categorías revisadas a la vista.
- **Se reunió el trabajo de los demás chats (rama `feat/inicio-orden`):** palabras mal escritas en el buscador (`e41b707`), 16 categorías que salían vacías (`4d5a1df`), Gasfitería pasa a Plomería y las freidoras de aire a Electrohogar (`eff540b`) y la nota de alertas (`ce8e405`). También entraron los cambios de Ramón en las alertas (`c8fd037`, `95aaaab`).
- **VPS:** instaladas las reglas nuevas de esas 16 categorías en el proceso de las 4 a. m.; respaldo del programa y de los datos en `/opt/busquedas/respaldo-2026-12-30`. La pasada guardó 592 páginas. Nueve de las 16 quedaron por fuera del tope de 600 y se actualizaron aparte.
- **Por decidir:** hay 913 búsquedas en la cola y el tope es 600 por pasada; lo que no entra se consulta en vivo cuando su copia pasa de 30 horas (tarda más en abrir).

**Pendientes**
1. César: probar el inicio en un teléfono real, sobre todo la velocidad de los carruseles.
2. Claude: revisar la actualización diaria del VPS del 2026-12-30, la primera automática con las 31 tiendas.
3. César: `GEMINI_API_KEY` en Hostinger, cambiar la clave de Resend, confirmar el código de AdSense y decir si el permiso de las tiendas incluye los logos.
4. Pocos productos todavía: juguetes para perros, peces y aceites para carro.

## 2026-12-30 — Textos del inicio más claros y AdSense

- **Inicio:** «El desayuno perfecto al mejor precio», con lo del desayuno primero; «Ofertas del día» sin flechas (se arrastran); «El mismo producto, distinto precio» dice el ahorro en pesos en vez de una línea de puntos; «iPhone 18» lleva a `/collection/iphone-18`; «Explora tecnología y electrodomésticos» con categorías en foto y botón a cada una.
- **Celular:** los títulos nuevos van en una sola línea.
- **Precios:** se compararon 54 productos de tecnología con las tiendas; 52 iguales y 2 con un cambio de Olímpica posterior a la lectura del día.
- **AdSense:** la metaetiqueta y `ads.txt` están en línea. César solicita la revisión.

**Pendientes**
1. César: solicitar la revisión en AdSense y mirar el inicio en un teléfono real.
2. Revisar la pasada de las 4 a. m. del VPS y decidir si el tope sube de 600 a 1.000 páginas.

## 2026-12-30 — D1 completo en el catálogo propio

- **Pedido:** faltaban productos de D1 y de Ara.
- **D1:** su página mostraba 231 porque salía de las búsquedas guardadas. Ahora el VPS copia todo su catálogo cada noche: 2.006 referencias, 1.272 disponibles en Bogotá. La página muestra 1.165; las demás están en categorías sin equivalente en el sitio. La consulta sin ciudad da 1.932, pero incluye lo que solo hay en otras zonas.
- **Servidor:** respaldo en `/opt/catalogo/respaldo-d1-20261231` (programa y esquema `catalogo`), ensayo sin guardar, carga y `d1` en `TIENDAS` de `copiar.sh`. Las cifras de las otras cinco tiendas no cambiaron.
- **Web:** `d1` en `TIENDAS_COPIADAS` (`src/lib/catalogoPlp.ts`).
- **Ara:** no está en el sitio. En la portada y en las páginas de Navidad y de su app no hay productos con precio, y su `robots.txt` pide no leer las secciones de ofertas. Falta que Ara entregue un archivo o un acceso.
- **Pendiente:** la copia de Éxito del 30 quedó incompleta por 50 productos de 42.886. Se usa la del día anterior como referencia de «al día», que vence a los 3 días. En el VPS el árbol de categorías aún dice «Gasfitería».
