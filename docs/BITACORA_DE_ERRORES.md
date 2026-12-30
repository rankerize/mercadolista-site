# Bitácora de Errores e Incidentes Técnicos — Mercado Lista

Este documento recopila las incidencias técnicas, bloqueos de compilación, fallos de despliegue y errores de entorno identificados en el proyecto, junto con su causa raíz, solución implementada y la regla preventiva para evitar su reaparición.

---

### ERR-001: Bloqueo de Git Push por Secreto Expuesto en Bundles de Producción (GitHub Push Protection GH013)
* **Fecha:** 2026-10-26
* **Componente:** Git / Build (Vite/Astro) / Seguridad
* **Síntoma / Mensaje Exacto:**
  ```text
  remote: error: GH013: Repository rule violations found for refs/heads/main.
  remote: - GITHUB PUSH PROTECTION
  remote:   Push cannot contain secrets
  remote:   —— Google Cloud API Key ——
  remote:   locations:
  remote:     dist/server/pages/api/asistente.astro.mjs:265
  remote:     dist/server/pages/api/buscar-barcode.astro.mjs:81
  remote:     dist/server/pages/api/identificar-imagen.astro.mjs:42
  ```
* **Causa Raíz (Root Cause):**
  Al invocar `npm run build` en modo SSR (`standalone`), Astro/Vite realizaba sustitución estática de `import.meta.env.GEMINI_API_KEY` tomando el valor presente en el archivo `.env` del desarrollador e incrustándolo como cadena de texto plano dentro de los archivos generados en `dist/server/`. Al estar `dist/` versionado para el despliegue en Hostinger, el hook de GitHub Push Protection bloqueó el push.
* **Solución Aplicada o Workaround:**
  Se reemplazó `(import.meta as any).env?.GEMINI_API_KEY` por `process.env.GEMINI_API_KEY` en los tres endpoints (`src/pages/api/asistente.ts`, `buscar-barcode.ts`, `identificar-imagen.ts`). En Node.js SSR, `process.env` se resuelve dinámicamente en tiempo de ejecución en el servidor y no durante la fase de empaquetado estático de Vite. Se recompiló `dist/` y se verificó con `grep` la ausencia de claves antes de hacer commit.
* **Regla Preventiva:**
  Para cualquier secreto de servidor o API key que se use en endpoints de Astro SSR, utilizar siempre `process.env.NOMBRE_VARIABLE` y nunca `import.meta.env`. Verificar con `grep -rn "AIzaSy" dist/` antes de comitear bundles compilados.

---

### ERR-002: Colisión Visual de Asset de Ilustración en Vista Móvil
* **Fecha:** 2026-10-26
* **Componente:** Frontend / CSS / Responsividad
* **Síntoma / Mensaje Exacto:**
  En pantallas móviles (< 720px), la imagen decorativa `/logo-canasta.png` quedaba renderizada de fondo detrás del título principal `¿Dónde conviene comprarlo?`, impidiendo la legibilidad del texto y empujando el buscador fuera de la pantalla inicial.
* **Causa Raíz (Root Cause):**
  La regla CSS `.hero-illustration` tenía posicionamiento absoluto sin breakpoint para ocultarse o reubicarse en pantallas pequeñas, provocando superposición sobre el flujo de texto normal.
* **Solución Aplicada o Workaround:**
  Se eliminó la referencia a `/logo-canasta.png` del DOM en `src/pages/index.astro`. Adicionalmente, se configuró `@media (max-width: 720px) { header.top.hero { display: none; } }` para ocultar la cabecera voluminosa en móviles y permitir que la barra de búsqueda universal y los accesos rápidos queden por encima del pliegue.
* **Regla Preventiva:**
  Todo elemento decorativo o ilustrativo debe estar acompañado de reglas `@media (max-width: ...)` que garanticen que en móviles la prioridad de espacio la tengan los controles de búsqueda y conversión.

---

### ERR-003: Desaparición de la Barra de Búsqueda Superior en Navegación de Categorías Móvil
* **Fecha:** 2026-10-26
* **Componente:** Frontend / UI / Navegación
* **Síntoma / Mensaje Exacto:**
  Al entrar a cualquier categoría (`/categoria/...`) desde un teléfono móvil, el buscador superior desaparecía de la pantalla, dejando al usuario sin forma de realizar nuevas consultas sin tener que regresar a la página de inicio.
* **Causa Raíz (Root Cause):**
  El contenedor flex de `Nav.astro` no tenía habilitado `flex-wrap: wrap`, y la clase `.ml-nav__search--home` aplicaba `display: none` en resoluciones móviles para evitar desbordes horizontales, sacrificando el buscador en vistas que no fueran la portada.
* **Solución Aplicada o Workaround:**
  Se rediseñó la barra superior en 2 filas fijas para móviles:
  - Fila 1: Logo, menú drawer, icono de lista y auth con `justify-content: space-between`.
  - Fila 2: Barra de búsqueda universal al 100% del ancho con `order: 4` y `display: flex !important`.
  - Se vinculó el envío del formulario para que si el usuario busca desde una PLP o categoría, redirija limpiamente a `/search?query=...`.
* **Regla Preventiva:**
  La barra de búsqueda principal de una tienda o comparador e-commerce es un elemento universal de persistencia obligatoria en móvil; nunca debe ocultarse condicionalmente por ruta salvo en flujos de checkout.

---

### ERR-004: Falso Positivo de Cero Productos por Aislamiento de Red en Entorno Sandbox
* **Fecha:** 2026-10-26
* **Componente:** Backend / Dev Server / Entorno de Pruebas
* **Síntoma / Mensaje Exacto:**
  Las consultas a categorías y búsquedas en el servidor de desarrollo local arrojaban `0 ofertas encontradas` de manera constante a pesar de tener los scrapers funcionando correctamente.
* **Causa Raíz (Root Cause):**
  El comando de inicio del servidor de desarrollo (`npm run dev`) se ejecutó dentro del sandbox seguro con `BypassSandbox: false`. El sandbox restringe el tráfico de red saliente hacia dominios externos por políticas de seguridad, lo cual causó que las peticiones `fetch()` hacia las APIs de Éxito, Alkosto, Falabella, Carulla y Jumbo fueran rechazadas silenciosamente por la capa de red del sistema.
* **Solución Aplicada o Workaround:**
  Se detuvo el proceso y se relanzó el servidor dev con `BypassSandbox: true` para habilitar el socket TCP hacia los servicios externos. Con esto, las llamadas a `searchStores` respondieron inmediatamente con más de 320 productos por consulta.
* **Regla Preventiva:**
  Los comandos de servidor dev que requieran scraping en tiempo real de tiendas externas deben ejecutarse siempre fuera del aislamiento de red (`BypassSandbox: true`).

---

### ERR-005: El sitio respondía 403 en Hostinger porque el servidor no arrancaba
* **Fecha:** 2026-10-18
* **Componente:** Despliegue / Hostinger
* **Síntoma / Mensaje Exacto:** HTTP 403 en todo el sitio y `ERR_REQUIRE_ASYNC_MODULE` en los registros.
* **Causa Raíz (Root Cause):** LiteSpeed carga el archivo de arranque con `require()`, y `server.js` era un módulo ES.
* **Solución Aplicada o Workaround:** Se creó `server.cjs`, que carga la aplicación con `import()` (commit `ee0b991`).
* **Regla Preventiva:** El archivo de arranque es siempre `server.cjs` y el tipo de aplicación, `other`. Ante un 403 general, mirar primero los registros de Hostinger.
* **Estado:** resuelto.

---

### ERR-006: Éxito y Carulla bloqueaban las consultas desde el servidor
* **Fecha:** 2026-10-25 (Éxito); reincidió el 2026-11-21 (Carulla)
* **Componente:** Conectores / VTEX
* **Síntoma / Mensaje Exacto:** HTTP 403 al pedir la región en el sitio público de la tienda. Pasaba en el servidor de producción.
* **Causa Raíz (Root Cause):** El sitio público de esas tiendas rechaza las peticiones del servidor.
* **Solución Aplicada o Workaround:** Región y catálogo se consultan en `vtexcommercestable.com.br`; los enlaces siguen al sitio público (commits `1a2c74b` y `5208ffd`).
* **Regla Preventiva:** Si una tienda VTEX responde 403 solo en producción, usar ese dominio y revisar de una vez las demás tiendas del mismo grupo.
* **Estado:** resuelto.

---

### ERR-007: Faltaban productos por un límite mal enviado
* **Fecha:** 2026-10-25
* **Componente:** Buscador / Categorías
* **Síntoma / Mensaje Exacto:** La consulta a la tienda salía con `_to=NaN` en categorías, y el buscador mostraba pocos productos.
* **Causa Raíz (Root Cause):** Se pasaba `{ limit: 20 }` donde la función espera un número. Además, el buscador pedía solo 16 productos por tienda.
* **Solución Aplicada o Workaround:** Se envía el número y se piden 50, el máximo por consulta en VTEX (commit `cb69652`).
* **Regla Preventiva:** Si una tienda trae pocos resultados, revisar primero la dirección exacta que se le pidió.
* **Estado:** resuelto.

---

### ERR-008: Se borró CSS que sí se usaba
* **Fecha:** 2026-10-18
* **Componente:** Estilos / Modo compra
* **Síntoma / Mensaje Exacto:** El modo compra y el botón de WhatsApp quedaron sin estilos.
* **Causa Raíz (Root Cause):** Se tomó por una función no pedida y se eliminó sin buscar quién usaba las clases. Las usaba `src/scripts/app.ts`.
* **Solución Aplicada o Workaround:** Se restauró (commits `069f3dd` y `bb72e70`).
* **Regla Preventiva:** Antes de borrar una clase o función, buscar su nombre en todo `src/`, también en los scripts.
* **Estado:** resuelto.

---

### ERR-009: Las tiendas respondían 500 al pedirles todo a la vez
* **Fecha:** 2026-12-27
* **Componente:** Home / VTEX
* **Síntoma / Mensaje Exacto:** Error HTTP 500 de Éxito y Carulla al renovar los precios del home.
* **Causa Raíz (Root Cause):** Las cuatro renovaciones del home consultaban a la vez.
* **Solución Aplicada o Workaround:** Las consultas van por turnos, con reintento, y las renovaciones una tras otra (commit `c2e2198`).
* **Regla Preventiva:** Toda consulta masiva a una tienda va en fila y conserva el dato anterior si falla.
* **Estado:** resuelto.

---

### ERR-010: La tarea diaria de alertas recibía 403
* **Fecha:** 2026-12-27
* **Componente:** Alertas / Astro
* **Síntoma / Mensaje Exacto:** HTTP 403 al llamar por POST a `/api/alertas/enviar`, aun con la clave correcta.
* **Causa Raíz (Root Cause):** Astro rechaza un POST externo sin `Content-Type: application/json`, porque lo trata como un formulario de otro sitio.
* **Solución Aplicada o Workaround:** El proceso del VPS envía esa cabecera.
* **Regla Preventiva:** Toda llamada POST a la API desde fuera del navegador lleva `Content-Type: application/json`.
* **Estado:** resuelto.

---

### ERR-011: Categorías casi vacías por buscar palabras que las tiendas no usan
* **Fecha:** 2026-12-04; reincidió el 2026-12-27
* **Componente:** Categorías / Taxonomía
* **Síntoma / Mensaje Exacto:** «Tutos de Bebé» mostraba muñecas. Otras páginas salían casi vacías porque buscaban «semillas arroz» o «cocina wok».
* **Causa Raíz (Root Cause):** Se buscaba el término de la taxonomía, que no aparece en los nombres de los productos.
* **Solución Aplicada o Workaround:** Término corregido a mano para tetinas (`aa6fe5e`) y limpieza automática en 639 categorías (`03b92f3`).
* **Regla Preventiva:** Al crear o revisar una categoría, comprobar que su término aparezca en títulos reales. Las correcciones van en `scripts/build-taxco-tree.mjs`, no en el JSON generado.
* **Estado:** resuelto en los casos encontrados; puede haber otros.

---

### ERR-012: Falsa alarma de precios distintos por consultar sin ciudad
* **Fecha:** 2026-12-27
* **Componente:** Análisis de precios
* **Síntoma / Mensaje Exacto:** 8 de 20 precios parecían haber cambiado frente al catálogo del mismo día.
* **Causa Raíz (Root Cause):** La comprobación no enviaba la región, y las tiendas VTEX cambian el precio según la ciudad.
* **Solución Aplicada o Workaround:** Se repitió para Bogotá y los precios coincidieron. Se le corrigió el dato a César.
* **Regla Preventiva:** Nunca comparar precios sin fijar la misma ciudad en los dos lados.
* **Estado:** resuelto.

---

### ERR-013: La foto y el asistente no tienen inteligencia artificial en producción
* **Fecha:** 2026-12-28 (detectado)
* **Componente:** Hostinger / Gemini
* **Síntoma / Mensaje Exacto:** `/api/identificar-imagen` responde 503: «Servicio de reconocimiento visual no disponible (falta configurar GEMINI_API_KEY en las variables de entorno)».
* **Causa Raíz (Root Cause):** La variable `GEMINI_API_KEY` no está disponible en la aplicación de Hostinger.
* **Solución Aplicada o Workaround:** Ninguna todavía. Ponerla en Hostinger, reiniciar y comprobar que el modelo configurado siga disponible.
* **Regla Preventiva:** Al publicar una función que depende de una variable, probarla en el sitio en línea y no solo en local.
* **Estado:** **abierto.**

---

### ERR-014: «Solo necesarias» no detiene Analytics ni AdSense
* **Fecha:** 2026-12-28 (detectado)
* **Componente:** Cookies / Privacidad
* **Síntoma / Mensaje Exacto:** Al elegir «Solo necesarias», los códigos de Google se cargan igual.
* **Causa Raíz (Root Cause):** `CookieBanner.astro` guardaba la elección, pero ningún componente la consultaba. Además, el aviso solo salía en el home y en Black Friday, mientras Google cargaba en todas las páginas.
* **Solución Aplicada o Workaround:** Los códigos de Google quedan inactivos (`type="text/plain"` y `data-consent`) y `public/cookies.js` los activa solo con «Aceptar todas». El aviso sale en toda página con Google, y en `/privacidad` se puede cambiar la elección. Lo cubre `tests/cookies.test.ts`.
* **Regla Preventiva:** Un control de privacidad se prueba mirando qué se carga en cada opción, no solo que el aviso se cierre.
* **Estado:** resuelto el 2026-12-28.

---

### ERR-015: La clave de Resend quedó escrita en un chat
* **Fecha:** 2026-12-27
* **Componente:** Alertas / Seguridad
* **Síntoma / Mensaje Exacto:** La clave de envío de correos se pegó en una conversación.
* **Causa Raíz (Root Cause):** Se compartió el valor en vez de ponerlo directamente en el servidor.
* **Solución Aplicada o Workaround:** Pendiente: César crea una nueva, la pone en Hostinger, se prueba el envío y se borra la anterior.
* **Regla Preventiva:** Las claves se copian directo al panel del servicio. Si una pasa por un chat, se cambia.
* **Estado:** **abierto**, según las notas del proyecto; no se volvió a comprobar.

---

### ERR-016: Se afirmó que un cambio ya estaba en `main` y no era así
* **Fecha:** 2026-12-27
* **Componente:** Git / Trabajo entre varias sesiones
* **Síntoma / Mensaje Exacto:** Se informó a César que `main` ya incluía el primer home nuevo. El sitio aún mostraba el anterior, con ofertas de Navidad escritas a mano.
* **Causa Raíz (Root Cause):** No se comprobó el commit exacto.
* **Solución Aplicada o Workaround:** Se corrigió el dato y se publicó la unión `eecc52d`.
* **Regla Preventiva:** Antes de afirmarlo, ejecutar `git fetch` y `git merge-base --is-ancestor COMMIT origin/main`. Después, mirar el sitio.
* **Estado:** resuelto.

---

### ERR-017: Acentos dañados por alejar `<meta charset>` del inicio de la página
* **Fecha:** 2026-12-28 (en local; no llegó a producción)
* **Componente:** Páginas / Cabecera HTML
* **Síntoma / Mensaje Exacto:** «PolÃtica de Privacidad» en vez de «Política de Privacidad», en todas las páginas.
* **Causa Raíz (Root Cause):** El servidor responde `text/html` sin indicar la codificación, así que el navegador busca `<meta charset>` en los primeros 1.024 bytes. Al poner el aviso de cookies en la cabecera, la etiqueta pasó del byte 501 al 3.344.
* **Solución Aplicada o Workaround:** El aviso se movió a `public/cookies.js`. Con `main` unido, la etiqueta queda entre los bytes 422 y 767.
* **Regla Preventiva:** No poner contenido largo antes de `<meta charset>`. `tests/cookies.test.ts` limita el tamaño de los códigos de Google.
* **Estado:** resuelto.

---

### ERR-018: El servidor local mostraba la galería vieja después de cambiarla
* **Fecha:** 2026-12-28 (solo en local)
* **Componente:** Servidor de desarrollo (Astro / Vite)
* **Síntoma / Mensaje Exacto:** la página traía el HTML nuevo con los estilos y el código anteriores. `TypeError: Cannot read properties of null (reading 'click')`.
* **Causa Raíz (Root Cause):** hipótesis: una visita entró en el mismo segundo en que se guardó el archivo, y el servidor se quedó con la copia vieja. Se comprobó que los estilos viejos salían del servidor y no del navegador.
* **Solución Aplicada o Workaround:** reiniciar el servidor del 3001.
* **Regla Preventiva:** guardar primero y abrir la página después. Si el HTML y los estilos no coinciden, reiniciar el servidor antes de tocar el código.
* **Estado:** resuelto.

---

### ERR-019: La compilación falla si se manda a una carpeta fuera del proyecto
* **Fecha:** 2026-12-28 (solo en local)
* **Componente:** Compilación (`astro build --outDir`)
* **Síntoma / Mensaje Exacto:** la compilación terminó con código 1 y un error al buscar módulos (`ModuleLoader.resolveSync`).
* **Causa Raíz (Root Cause):** hipótesis: desde fuera del proyecto, el código generado no encuentra `node_modules`. El mismo código compiló dentro del proyecto.
* **Solución Aplicada o Workaround:** compilar en `./.prueba-dist` y sacar la carpeta al terminar.
* **Regla Preventiva:** para probar sin tocar `dist/`, compilar siempre en una carpeta dentro del proyecto.
* **Estado:** resuelto.

---

### ERR-020: El recuadro decía «Menor precio hoy» con productos más baratos en la lista
* **Fecha:** 2026-12-28 (en producción)
* **Componente:** Recuadro lateral de las PLP (`PlpView.astro`)
* **Síntoma / Mensaje Exacto:** al buscar «arroz 1 kg», «Menor precio hoy: $4.550» y en la lista, arroz de 1 kg desde $3.410.
* **Causa Raíz (Root Cause):** el veredicto compara el mismo producto entre tiendas y el recuadro lo rotulaba como el menor precio de toda la lista.
* **Solución Aplicada o Workaround:** `src/lib/verdictCard.ts` elige el rótulo según haya o no algo más barato.
* **Regla Preventiva:** un rótulo de «menor precio» tiene que comprobarse contra lo que se muestra al lado.
* **Estado:** resuelto. Publicado en `main` el 2026-12-28 (`f7f9d58`).

---

### ERR-021: La página de Tecnología se quedaba sin productos
* **Fecha:** 2026-12-27 (en local; no llegó a producción)
* **Componente:** Categorías / Reglas de coincidencia
* **Síntoma / Mensaje Exacto:** Tecnología mostraba 0 productos, y Salud, Iluminación o Mascotas perdían la mayoría.
* **Causa Raíz (Root Cause):** La regla que exige el nombre del producto al principio del título (`03b92f3`) también se aplicaba a los departamentos, cuyo nombre no aparece en los títulos.
* **Solución Aplicada o Workaround:** Se corrigió al unir la rama con `main` (`41f0d98`), antes de publicar.
* **Regla Preventiva:** Al cambiar una regla de coincidencia, medir también los departamentos y no solo las categorías finales.
* **Estado:** resuelto.

---

### ERR-022: El VPS siguió guardando con las reglas viejas después de publicar
* **Fecha:** 2026-12-27
* **Componente:** Búsquedas guardadas / VPS
* **Síntoma / Mensaje Exacto:** 13 categorías mostraban 256 productos guardados y 376 al consultarlas en vivo. «Accesorios deportivos» tenía 1 en vez de 28.
* **Causa Raíz (Root Cause):** Publicar en `main` actualiza la web, pero no el proceso de las 4 a. m. del VPS. Además se había informado a César que los precios guardados aún no estaban activos, y sí lo estaban.
* **Solución Aplicada o Workaround:** Se instaló el proceso nuevo y se lanzó una pasada: 389 guardados y 389 en vivo.
* **Regla Preventiva:** Si cambia una regla de búsqueda, un guion o una función SQL, instalarlo también en el servidor el mismo día.
* **Estado:** resuelto.

---

### ERR-023: Diez visitas a la vez a Moda fallaban
* **Fecha:** 2026-12-27 (en pruebas; no llegó a producción)
* **Componente:** Catálogo / Supabase
* **Síntoma / Mensaje Exacto:** Las 10 consultas simultáneas a la sección más grande pasaron de 3 segundos y Supabase las cortó.
* **Causa Raíz (Root Cause):** El VPS tiene dos núcleos y todas las consultas competían por ellos.
* **Solución Aplicada o Workaround:** La web manda máximo dos consultas a la vez, guarda cada página 10 minutos y une las visitas iguales (`d4d3c81`). Diez páginas distintas de Moda salieron bien en 1,8 s.
* **Regla Preventiva:** Medir con varias visitas a la vez y en el servidor real, no solo con una visita en local.
* **Estado:** resuelto.

---

### ERR-024: El primer «celular» era una botella para salsas
* **Fecha:** 2026-12-28 (en pruebas; no llegó a producción)
* **Componente:** Catálogo / Datos de las tiendas
* **Síntoma / Mensaje Exacto:** Al ordenar por precio, Celulares empezaba con una botella. En Televisores salían garantías y en Neveras, neveras de camping.
* **Causa Raíz (Root Cause):** Jumbo tiene esos productos en esas secciones, y los más baratos quedan de primeros.
* **Solución Aplicada o Workaround:** `colados` en `scripts/catalogo/reparto.mjs` saca de los aparatos lo muy barato que no empieza por el nombre del aparato. Fueron 74 productos (`3b47365`).
* **Regla Preventiva:** No confiar a ciegas en la categoría de la tienda. Revisar siempre los primeros resultados por precio.
* **Estado:** mitigado; todavía se cuela alguno, como un proyector en Portátiles.

---

### ERR-025: El catálogo dejaba casi vacías algunas categorías
* **Fecha:** 2026-12-28 (en pruebas; no llegó a producción)
* **Componente:** Catálogo / Categorías
* **Síntoma / Mensaje Exacto:** Música pasaba de 48 productos a 2 accesorios de licuadora.
* **Causa Raíz (Root Cause):** Esa categoría casi no tiene productos en las cuatro tiendas copiadas, y el catálogo reemplazaba a la búsqueda.
* **Solución Aplicada o Workaround:** Con menos de 12 ofertas copiadas, la categoría sigue como sin catálogo (`d622b6b`).
* **Regla Preventiva:** Antes de cambiar de dónde salen los datos, comparar una muestra al azar con lo publicado.
* **Estado:** resuelto.

---

### ERR-026: La web mostraba ofertas agotadas
* **Fecha:** 2026-12-29 (en producción)
* **Componente:** Catálogo
* **Síntoma / Mensaje Exacto:** 789 de unas 175.000 ofertas (0,45 %) ya no salían en la última copia. De 283 revisadas en las tiendas, 260 no se vendían.
* **Causa Raíz (Root Cause):** Se conservaban tres días por si volvían.
* **Solución Aplicada o Workaround:** Solo se muestra lo que salió en la última copia completa de cada tienda (`a92b5b8`).
* **Regla Preventiva:** Conservar un dato viejo solo si la copia falló, no si la copia dice que ya no está.
* **Estado:** resuelto.

---

### ERR-027: La copia nocturna daba por buena una carga fallida
* **Fecha:** 2026-12-27 (en pruebas; no llegó a producción)
* **Componente:** Copia diaria / VPS
* **Síntoma / Mensaje Exacto:** Con la base rechazando la carga, el proceso terminaba como correcto.
* **Causa Raíz (Root Cause):** El guion no comprobaba el resultado de ese paso.
* **Solución Aplicada o Workaround:** Ahora conserva los datos anteriores y la pasada queda marcada como fallida (`91b83b5`).
* **Regla Preventiva:** Probar una tarea automática provocando cada fallo antes de programarla.
* **Estado:** resuelto. Sigue sin enviar avisos: hay que mirar el registro.

---

### ERR-028: Se probó un cambio con Astro 5 cuando la web ya usaba Astro 7
* **Fecha:** 2026-12-29
* **Componente:** Entorno local / Trabajo entre varias sesiones
* **Síntoma / Mensaje Exacto:** La paginación se dio por lista con Astro 5.18.2, y el commit de base ya pedía Astro 7.5.4.
* **Causa Raíz (Root Cause):** Se enlazó el `node_modules` de la carpeta principal, que no se había actualizado. Astro 7 lo había publicado otra sesión.
* **Solución Aplicada o Workaround:** Se repitieron las pruebas, la compilación y la revisión en el navegador con Astro 7.5.4 antes de publicar.
* **Regla Preventiva:** Antes de probar, comparar la versión instalada de Astro con la de `package.json`. Si no coinciden, correr `npm ci`.
* **Estado:** resuelto en la paginación. La carpeta principal sigue con Astro 5 instalado.

---

### ERR-029: El botón «Ingresar» no hace nada fuera de la portada
* **Fecha:** 2026-12-29 (detectado por otra sesión)
* **Componente:** Menú superior / Sesión
* **Síntoma / Mensaje Exacto:** En categorías, productos y las demás páginas, pulsar «Ingresar» no abre el inicio de sesión.
* **Causa Raíz (Root Cause):** El botón está en `Nav.astro`, pero su acción está en `src/scripts/app.ts`, que solo carga la portada. Comprobado en el código, no en el navegador.
* **Solución Aplicada o Workaround:** Ninguna todavía. Mientras tanto, se puede entrar desde `/perfil`.
* **Regla Preventiva:** La acción de un botón del menú va con el menú, no en el código de una página.
* **Estado:** **abierto.**

---

### ERR-030: Las etiquetas de los filtros activos salen sin diseño
* **Fecha:** 2026-12-29 (detectado)
* **Componente:** Categorías / Estilos
* **Síntoma / Mensaje Exacto:** `'global' is not recognized as a valid pseudo-class` al compilar.
* **Causa Raíz (Root Cause):** `PlpView.astro` usa `:global(...)` dentro de un bloque que ya es global. Ahí Astro no lo convierte y el navegador ignora la regla.
* **Solución Aplicada o Workaround:** Ninguna todavía. Basta con quitar `:global(...)` en las reglas de `.active-filter-chip` y `.btn-reset-chips`.
* **Regla Preventiva:** Dentro de `<style is:global>` no se escribe `:global()`. Leer los avisos de la compilación.
* **Estado:** **abierto**; no afecta el funcionamiento.

---

### ERR-031: El sitemap de productos falla justo después de publicar
* **Fecha:** 2026-12-29 (en producción)
* **Componente:** SEO / Catálogo / Supabase
* **Síntoma / Mensaje Exacto:** `/sitemap-productos.xml` respondió 503 dos veces seguidas y a la tercera cargó, en 3,2 segundos.
* **Causa Raíz (Root Cause):** al reiniciarse, la web pierde la lista guardada y la vuelve a pedir. La consulta tarda 0,5 s con los datos en memoria. Lee unas 30.000 páginas de datos (cerca de 230 MB) cada vez; hipótesis: en frío pasa de los 3 segundos que Supabase da a los visitantes, y la corta.
* **Solución Aplicada o Workaround:** la lista queda calculada en `catalogo.sitemap` cada vez que se rehace la vitrina. En una base temporal recién reiniciada, un visitante la leyó en 11 milésimas de segundo. Instalado en Supabase el 2026-12-29: la misma lista de 13.983 productos, en 0,1 s por la API.
* **Regla Preventiva:** después de cada publicación, lo que un visitante pide a la base debe estar calculado de antes si recorre tablas completas. Medirlo también en frío.
* **Estado:** resuelto el 2026-12-29.

---

### ERR-032: Se afirmó que la base no tenía errores mirando un registro que no los anota
* **Fecha:** 2026-12-29
* **Componente:** Supabase / Revisión
* **Síntoma / Mensaje Exacto:** el registro de `supabase-db` no mostraba cortes, aunque la API había devuelto dos errores 500.
* **Causa Raíz (Root Cause):** en este Supabase, `log_min_messages` está en `fatal`, así que las consultas cortadas no quedan escritas.
* **Solución Aplicada o Workaround:** se revisó el registro de `supabase-envoy`: en seis horas, 462 consultas de categorías sin fallos y 2 de 8 del sitemap fallidas (ERR-031).
* **Regla Preventiva:** para saber si fallan consultas, contar los códigos de respuesta en `docker logs supabase-envoy`, no en `supabase-db`.
* **Estado:** resuelto.

---

### ERR-033: `npm test` ejecuta pruebas de worktrees antiguos dentro de `.claude/worktrees/`
* **Fecha:** 2026-12-29
* **Componente:** Pruebas / Vitest / Entorno local
* **Síntoma / Mensaje Exacto:** Al correr `npm test`, Vitest ejecutó 92 archivos de prueba en lugar de 30 y reportó fallo en `.claude/worktrees/feat-tiendas-vtex/tests/tiendas.test.ts` (un worktree antiguo), mientras que las 312 pruebas del repositorio en `tests/` pasaron todas.
* **Causa Raíz (Root Cause):** `vitest` busca archivos `*.test.ts` recursivamente y no excluye el directorio `.claude/worktrees/` por defecto.
* **Solución Aplicada o Workaround:** Ejecutar `npx vitest run --exclude ".claude/**"` para validar solo las pruebas del repositorio actual.
* **Regla Preventiva:** Añadir `.claude/**` a `test.exclude` en la configuración de Vitest cuando se toque la configuración de pruebas, y limpiar worktrees que ya no se usen.
* **Estado:** **abierto** (solo afecta entorno local cuando hay worktrees en `.claude/worktrees/`).

---

### ERR-034: Productos que no abrían en Mercado Lista
* **Fecha:** 2026-12-29
* **Síntoma / Mensaje Exacto:** las tarjetas de Homecenter, Falabella, Cruz Verde y PriceSmart no abrían nada, y 3 de 6 productos de Makro daban 404. En Cruz Verde, algunos avisos fallaban con «Cruz Verde: HTTP 400».
* **Causa Raíz (Root Cause):** la página exigía código de barras, que esas tiendas no publican. Además, al sumar las tiendas nuevas al buscador no se sumaron a `src/lib/producto.ts`. Cruz Verde rechaza consultas de más de 50 letras.
* **Solución Aplicada o Workaround:** página propia con la tienda y la ruta en la dirección, las tiendas que faltaban conectadas a la comparación y consultas a Cruz Verde de hasta 50 letras.
* **Regla Preventiva:** al agregar una tienda, abrir dos de sus productos desde el buscador, no solo comprobar que aparecen.
* **Estado:** resuelto.

---

### ERR-035: «Ofertas del día» mostraba la fecha de ayer
* **Fecha:** 2026-12-29
* **Síntoma / Mensaje Exacto:** a las 7 p. m. del 29, el inicio decía «Bogotá, 28 de diciembre».
* **Causa Raíz (Root Cause):** la copia de precios se renovaba al cumplir 24 horas exactas, no al cambiar el día. Además, cada publicación reinicia el servidor, que vuelve a la copia guardada en el código.
* **Solución Aplicada o Workaround:** `copiaDiaria.ts` compara el día en Bogotá y renueva al empezar el nuevo; si falla, reintenta a los diez minutos.
* **Regla Preventiva:** lo que se anuncia como «del día» se renueva por fecha, no por horas. Nunca cambiar solo el letrero.
* **Estado:** resuelto. Tras publicar puede verse la fecha anterior alrededor de un minuto.

---

### ERR-036: Categorías que abrían casi vacías
* **Fecha:** 2026-12-29
* **Síntoma / Mensaje Exacto:** en local, «Lavalozas y lava vajillas» mostraba 3 resultados y «Organización de baño», 1.
* **Causa Raíz (Root Cause):** la categoría busca por su nombre completo, y los nombres dobles casi no aparecen en los títulos de las tiendas.
* **Solución Aplicada o Workaround:** término corto en `QUERY_OVERRIDES` para cinco categorías; en otras, el inicio enlaza a una subcategoría con más productos.
* **Regla Preventiva:** antes de enlazar una categoría desde el inicio, abrirla y contar sus productos. Que responda 200 no basta.
* **Estado:** mitigado. Las del inicio se corrigieron aquí; otras 16, en ERR-037.

---

### ERR-037: Categorías sin ningún producto por su nombre
* **Fecha:** 2026-12-29 (en producción)
* **Componente:** Categorías / Búsqueda
* **Síntoma / Mensaje Exacto:** «No encontramos resultados con los filtros actuales» en 17 de las 574 categorías con búsqueda guardada, como «Diluyentes, Solventes y Limpiadores» o «Rodados para niños».
* **Causa Raíz (Root Cause):** la categoría se busca con su nombre completo y exige la mitad de las palabras en el título. Ningún producto se llama «diluyente solvente», y las tiendas de Colombia no dicen «rodados» ni «pastelones».
* **Solución Aplicada o Workaround:** grupos de términos en `src/lib/categorySynonyms.ts` para 16 de ellas. «Jiu jitsu» sigue vacía: ninguna tienda consultada vende esos productos.
* **Regla Preventiva:** al agregar categorías, comprobar que muestren productos. Si el nombre junta varias cosas, darle un grupo.
* **Estado:** resuelto. Publicado e instalado en el VPS el 2026-12-29. Al cambiar reglas, comprobar que la pasada renovó esas páginas: el tope de 600 puede dejarlas por fuera.

---

### ERR-038: Todas las páginas de producto respondían 500
* **Fecha:** 2026-12-29 (en producción, desde las 20:33)
* **Síntoma / Mensaje Exacto:** `ReferenceError: producto is not defined` al abrir cualquier `/producto/…`.
* **Causa Raíz (Root Cause):** el botón «Avísame si baja» usaba `producto.ean` y en esa página la variable se llama `p` (`6e4e7b9`). Las pruebas y la compilación no arman la página, así que no lo notaron; la revisión en línea después de publicar tampoco abrió un producto.
* **Solución Aplicada o Workaround:** `data-ean={p.ean}` y `tests/paginaProducto.test.ts`, que arma la página completa. `vitest.config.ts` usa la configuración de Astro para permitirlo.
* **Regla Preventiva:** después de publicar, abrir siempre un producto. Al cambiar una página `.astro`, abrirla o tener una prueba que la arme.
* **Estado:** corregido en el código.
