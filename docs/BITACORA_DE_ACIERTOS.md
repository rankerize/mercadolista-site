# Bitácora de aciertos — Mercado Lista

Lo que funcionó y conviene repetir. Cada entrada dice qué se hizo, con qué dato se comprobó y cuándo volver a usarlo.

---

### OK-001: Comparar por código de barras
* **Fecha:** 2026-12-27
* **Qué se hizo:** el home une productos de distintas tiendas por su código de barras y no por el nombre.
* **Resultado:** en el catálogo aparecieron 3.555 productos presentes en 3 o 4 tiendas con más de 15 % de diferencia.
* **Cuándo repetirlo:** siempre que se afirme que es el mismo producto. Falabella no publica el código: ahí se compara modelo y capacidad, o no se compara.

---

### OK-002: Guardar las búsquedas de madrugada, con respaldo en vivo
* **Fecha:** 2026-12-27
* **Qué se hizo:** el VPS consulta las tiendas a las 4 a. m. y la web lee lo guardado. Si falta o está viejo, consulta en vivo.
* **Resultado:** las páginas tardaban de 1,5 a 3 segundos consultando en cada visita; en la medición local, una búsqueda pasó de 3,2 a 0,01 segundos. El 28 de diciembre el sitio ya mostraba precios de la pasada de las 4 a. m.
* **Cuándo repetirlo:** en datos que muchos visitantes piden y cambian pocas veces al día.

---

### OK-003: Renovar los precios del home sin base de datos
* **Fecha:** 2026-12-27
* **Qué se hizo:** el servidor guarda una copia y la renueva cuando tiene más de 24 horas y alguien visita el home. Desde el 2026-12-29 la renueva al cambiar el día (ERR-035).
* **Resultado:** funciona en Hostinger sin otro servicio. El 28 de diciembre los bloques del home ya mostraban la fecha de ese día.
* **Cuándo repetirlo:** en bloques pequeños de datos. Para miles de productos, usar la base de datos.

---

### OK-004: Que una tienda caída no tumbe la página
* **Fecha:** desde 2026-10
* **Qué se hizo:** cada tienda se consulta por separado, con tiempo máximo, y su error no afecta a las demás.
* **Resultado:** los bloqueos de Éxito y Carulla (ERR-006) dejaron sin datos a esas tiendas, no al comparador.
* **Cuándo repetirlo:** en toda conexión nueva con un servicio externo.

---

### OK-005: Mostrar comparaciones y no los descuentos de las tiendas
* **Fecha:** 2026-12-27
* **Qué se hizo:** el home no copia banners ni porcentajes. Muestra cuánto cuesta lo mismo en otras tiendas.
* **Resultado:** ese día, una nevera Mabe en oferta en Alkosto costaba $1.849.900 allí y $1.789.900 en Jumbo.
* **Cuándo repetirlo:** en cualquier sección de ofertas. Nunca escribir precios a mano en el código.

---

### OK-006: Unir y probar en una carpeta aparte antes de publicar
* **Fecha:** 2026-12-27
* **Qué se hizo:** la rama se unió con `main` en un `git worktree`, se probó y compiló todo junto, y solo entonces se publicó.
* **Resultado:** 135 pruebas aprobadas antes de subir y 11 direcciones comprobadas en línea después. No se tocaron los cambios de otras sesiones.
* **Cuándo repetirlo:** en cada publicación.

---

### OK-007: Leer el precio en la tienda y no aceptar el del navegador
* **Fecha:** 2026-12-27
* **Qué se hizo:** en «Avísame si baja», el servidor consulta el precio en la tienda antes de guardarlo.
* **Resultado:** nadie puede crear avisos con precios inventados. Está cubierto por `tests/seguimiento.test.ts`.
* **Cuándo repetirlo:** con cualquier dato que se guarde o se envíe por correo.

---

### OK-008: Confirmar el correo con un botón
* **Fecha:** 2026-12-27
* **Qué se hizo:** abrir el enlace del correo no basta para confirmar; hay que pulsar un botón. La baja borra los datos.
* **Resultado:** un antivirus que abre enlaces no confirma por la persona. César recibió un correo real enviado desde producción.
* **Cuándo repetirlo:** en suscripciones y en cualquier acción importante que empiece en un correo.

---

### OK-009: Páginas de producto sin depender del catálogo
* **Fecha:** 2026-12-28
* **Qué se hizo:** cada página pregunta a ocho tiendas por el código de barras cuando alguien la abre, y guarda la respuesta 15 minutos.
* **Resultado:** se publicó con el catálogo propio aún apagado. En línea, el café respondió en 0,5 s ya guardado, y un televisor y una olla en 2 a 2,5 s.
* **Cuándo repetirlo:** cuando un dato cambie a diario y se pueda pedir por un código exacto.

---

### OK-010: Un tope de consultas aparte para los robots
* **Fecha:** 2026-12-28
* **Qué se hizo:** 10 páginas de producto nuevas por minuto para robots y 60 para personas.
* **Resultado:** un buscador que recorra miles de páginas no gasta el cupo de las personas. Está cubierto por `tests/producto.test.ts`. Falta ver su efecto real en Search Console.
* **Cuándo repetirlo:** en cualquier página pública que consulte a las tiendas en vivo.

---

### OK-011: Un catálogo propio para completar las categorías
* **Fecha:** 2026-12-29
* **Qué se hizo:** el VPS copia cada noche Éxito, Carulla, Jumbo y Olímpica, y ubica cada producto en nuestro árbol de categorías. La web lee esa copia y suma las demás tiendas en vivo.
* **Resultado:** Tecnología pasó de 29 a 5.388 productos, Moda de 32 a 25.096 y Belleza de 1 a 10.548. Las páginas tardan más en abrir: de 2 a 3 segundos, cuando con precios guardados bajaban de 1.
* **Cuándo repetirlo:** cuando buscar por texto no alcance porque las tiendas no nombran así sus productos.

---

### OK-012: Encender con un interruptor y volver solo a lo anterior
* **Fecha:** 2026-12-29
* **Qué se hizo:** el catálogo se publicó apagado y se encendió después con la variable `CATALOGO`. Si la base falla o los datos tienen más de tres días, la web vuelve sola a los precios guardados o a la consulta en vivo.
* **Resultado:** se encendió sin publicar código. En seis horas de ese día hubo 462 consultas de categorías a la base y ninguna falló. Una caída simulada no tumbó las páginas.
* **Cuándo repetirlo:** en todo cambio grande de dónde salen los datos.

---

### OK-013: Provocar los fallos antes de programar una tarea
* **Fecha:** 2026-12-27
* **Qué se hizo:** la copia nocturna se probó con tiendas simuladas que bloqueaban, fallaban o respondían casi vacías, y con la base rechazando la carga.
* **Resultado:** apareció el ERR-027 antes de programarla. La primera copia automática, el 29 de diciembre, terminó completa en las cuatro tiendas y sin bloqueos.
* **Cuándo repetirlo:** en cualquier proceso que corra sin que nadie lo mire.

---

### OK-014: Comparar la web antes y después de publicar
* **Fecha:** 2026-12-29
* **Qué se hizo:** un guion abre las mismas páginas antes y después de cada publicación, y compara estado y cantidad de productos.
* **Resultado:** en las publicaciones del 28 y 29 de diciembre se confirmó en minutos que lo demás seguía igual.
* **Cuándo repetirlo:** en cada publicación, junto con OK-006.

---

### OK-015: Abrir más páginas a Google sin cargar a las tiendas
* **Fecha:** 2026-12-29
* **Qué se hizo:** cada página de una categoría tiene su dirección y enlaces normales, con un tope de 50 por categoría. Desde el servidor, las páginas 2 en adelante no consultan a las tiendas. El sitemap de productos lista solo los que venden dos o más cadenas.
* **Resultado:** en Celulares, la primera página enlaza 12 productos propios y las 30 siguientes, 507. En local, esas 30 páginas tardaron 2,2 segundos en total. Falta ver el efecto en Search Console.
* **Cuándo repetirlo:** al abrir muchas direcciones nuevas: poner un tope, medir y después ampliar.

---

### OK-016: Consultar Hostinger con Claude in Chrome
* **Fecha:** 2026-12-29
* **Qué se hizo:** hPanel se consultó con la extensión Claude in Chrome (herramientas `mcp__claude-in-chrome__*`), sobre el Chrome de la persona. Necesita la extensión instalada con su cuenta de Claude y la sesión de Hostinger abierta en Chrome; la contraseña la escribe la persona.
* **Rutas** (todas bajo `https://hpanel.hostinger.com`):
  - Dominios, vencimiento y autorrenovación: `/domains`
  - DNS y nameservers: `/domain/mercadolista.com/dns`
  - Tablero del sitio: `/websites/mercadolista.com`
  - Registros de ejecución: `/websites/mercadolista.com/runtime-logs`
  - Compilación y versión exacta de Node: «Ver detalles» del último despliegue, en el tablero.
* **Resultado:** ese día se leyeron el dominio (vence el 18 de octubre de 2027), los DNS y el registro de compilación (Node v22.24.0; el tablero solo dice `22.x`).
* **Lo que no funcionó:** el conector MCP del plugin de Hostinger siguió en `needs_auth` después de iniciar sesión, y el navegador integrado de la app quedó en la verificación de Cloudflare.
* **Cuándo repetirlo:** para consultar el estado de producción cuando el conector no esté disponible. Solo consulta: cualquier cambio en hPanel (DNS, variables, redistribuir) requiere el visto bueno de César antes.

---

### OK-017: Guardar las fotos de las categorías en el sitio
* **Fecha:** 2026-12-29
* **Qué se hizo:** cada foto se eligió a la vista entre varias de las tiendas y se guardó reducida en `public/categorias`, en vez de enlazar la de la tienda.
* **Resultado:** 157 fotos pesan 876 KB en total y no se rompen si la tienda cambia la suya, como pasó con el Motorola G06. Mirarlas evitó errores: al buscar «moto eléctrica» salían juguetes.
* **Cuándo repetirlo:** en fotos fijas de la portada. Las de producto siguen viniendo de la tienda, porque cambian con el precio.

---

## Plantilla

```
### OK-00N: título corto
* **Fecha:** AAAA-MM-DD
* **Qué se hizo:**
* **Resultado:** el dato que lo demuestra
* **Cuándo repetirlo:**
```
