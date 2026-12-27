# Bitácora de Sesión — Mercado Lista (Comparador de Precios Colombia)
**Fecha y Hora:** 2026-10-26 21:55
**Responsable:** César Jiménez / Antigravity AI
**Entorno afectado:** Local (Astro Node Standalone), Git y Producción (Hostinger LiteSpeed/Passenger)
**Estado de Git:** Rama `main`, 28/28 pruebas unitarias superadas.

---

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

## 2026-11-30 — Supabase autoalojado: tablas, entrada con Google y primera copia

Guía completa para el equipo: [`SUPABASE.md`](SUPABASE.md).

### Objetivos cumplidos
- Revisión del Supabase del VPS.
- Tablas y permisos de listas y usuarios: probados con `rollback` y aplicados (vacíos).
- Entrada con Google en Supabase: probada desde la app local.
- Modo Supabase local; Firebase sigue por defecto. 33 pruebas pasaron.
- Una copia cifrada manual. **Restauración sin probar.**

### Cambios en el VPS
- `/opt/supabase/.env`: nombre de Studio, variables de Google y retorno a `localhost:3001`.
- `/opt/supabase/docker-compose.yml`: activadas cuatro líneas de Google.
- Copias previas en `/opt/supabase/`: `.env.bak-nombre-20261130`, `.env.bak-google-*` y `docker-compose.yml.bak-google-*`.
- Contenedores recreados: solo `supabase-studio` y `supabase-auth`.
- Base: migración `20261130000000_listas_y_usuarios` aplicada con `psql`. 1 usuario de prueba creado al entrar con Google.
- Nuevos: `/opt/supabase-admin/configurar-google.sh`, `/opt/backups/supabase/supabase-backup.sh` y la copia `supabase-20261201T003239Z.tar`.
- Durante una revisión se lanzó un contenedor temporal de `postgres:16-alpine` sin red, con `--rm`; no era necesario.

### Fuera del VPS
- Google Cloud `mercadologo`: cliente OAuth `Mercado Lista - Supabase`. No se editó el cliente que ya existía.
- Backblaze B2: tres buckets reportados como creados; sin verificar.
- Mac: instalado `age` 1.3.2; llave privada de las copias fuera del repositorio.

### Zonas protegidas (lo que NO se tocó)
- La web publicada, Firebase Auth y los datos de Firestore.
- Las demás aplicaciones del VPS y la configuración de Traefik.
- La rama `feat/sinonimos-categorias`.

### Estado del repositorio
- Rama `feat/supabase-auth`, creada desde `main` en un worktree aparte.
- No se tocó `main`. Para saber si la rama ya está en el remoto: `git ls-remote --heads origin feat/supabase-auth`.

### Errores y fricciones
- ERR-005 a ERR-009 en [`BITACORA_DE_ERRORES.md`](BITACORA_DE_ERRORES.md). ERR-008 sigue abierto.

### Pendientes
Lista en la sección 8 de [`SUPABASE.md`](SUPABASE.md). Lo primero: cambiar el secreto de Google (César) y ensayar la restauración. Para el producto, lo siguiente es conectar las listas con datos de prueba.

### Adición del 2026-11-30 — seguimiento de productos (primer paso)
- Copia previa en el VPS: `supabase-20261201T015117Z.tar` (huella correcta; restauración sin probar).
- Migración `20261201000000_productos_seguidos`: pruebas con `rollback` correctas y después aplicada. Dos tablas vacías.
- Verificado: RLS, `anon` sin permisos (la API pública responde 401), contenedores `healthy`, 46 pruebas.
- Botón revisado en la página de resultados, también en tamaño móvil. Después, el usuario confirmó que seguir un producto funciona; en la base quedó 1 producto con su precio inicial en el historial. «Dejar de seguir» no se ha probado desde la app.
- No se tocó Firebase ni la web publicada.

### Adición del 2026-11-30 — revisión automática de precios
- Instalado `/opt/revisor-precios/` y activado `revisor-precios.timer` (10:00 UTC).
- Descargada `node:22-alpine` (239 MB según `docker image inspect`); la conserva el contenedor
  `revisor-precios-imagen`, creado y no iniciado. No se modificó la limpieza diaria.
- Ensayo desde el VPS: 5 de 5. Primera pasada real: 5 precios guardados, sin cambios de precio.
- El servicio de systemd se ejecutó con éxito sin nada pendiente. **Aún no se ha visto una pasada
  disparada por el temporizador.**
- Se bajó el plazo mínimo de 20 a 6 horas: con 20, la pasada diaria siguiente no habría revisado nada.
- No se tocaron las demás aplicaciones, Firebase ni la web publicada. 60 pruebas pasan.

### Nota del 2026-12-27 — seguimiento del revisor
- El temporizador se ha ejecutado solo; la última pasada fue el 2026-12-27 a las 10:05 UTC.
  Historial: 135 precios; 2 productos con algún cambio.
- Pasadas recientes: un producto de Jumbo (Tajada 5 Und 65g) no aparece desde el 24 y el 27
  tampoco apareció uno de D1. No se anota precio en esos casos. **Causa sin comprobar**; el
  conector descarta las ofertas no disponibles, así que puede ser falta de existencias.
- `main` avanzó 2 commits (presupuesto de recetas). No tocan los archivos de esta rama.
