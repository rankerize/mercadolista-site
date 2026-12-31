# Catálogo propio de Mercado Lista

Estado: fases 0 y 1 (Jumbo) probadas, y fase 2 en curso con Olímpica, Éxito y Carulla, en una base local (contenedor `catalogo-fase0`, Postgres 17).
Ningún cambio en bases de datos remotas.

## Problema

Hoy cada búsqueda consulta las tiendas en vivo y se queda con la primera página
(hasta 50 resultados por tienda). En búsquedas amplias eso deja por fuera la mayoría de
los productos disponibles; ver la tabla de la fase 1. En búsquedas concretas no: para
«leche entera» en Jumbo, la web ya muestra los 27 disponibles en Bogotá, y los demás de
los 63 que informa la tienda no están disponibles o no son leche entera.

## Objetivo

Tener en una base de datos los productos de cada tienda, con sus precios, actualizados
por un proceso programado. La búsqueda lee de esa base en lugar de pedir a las tiendas
en cada consulta.

## Dónde vive

La base de Mercado Lista es el Supabase autoalojado (VPS de `vps-fala`, según la memoria
del proyecto). **No** es ninguno de los proyectos de la cuenta en la nube
(`Saga Filtros`, `autorodamientosla66`, `Orlans`): son de otros clientes.

El esquema debe ir como migración nueva detrás de `20261201000000_productos_seguidos.sql`
en la rama `feat/supabase-auth`, que es donde trabaja la otra sesión de la migración.

## Esquema propuesto

El SQL está en `scripts/catalogo/esquema.sql` (tablas) y `scripts/catalogo/plp.sql` (la vitrina y
la función que usa la web). Los dos se pueden repetir.

- Las tablas viven en el esquema `catalogo`, no en `public`. En el Supabase del VPS toda tabla nueva
  de `public` nace con permisos de lectura y escritura para visitantes; `catalogo` no se expone en la
  API ni da permisos a nadie. La web solo puede llamar `public.catalogo_plp`, `public.catalogo_tienda` y `public.catalogo_sitemap`.
- `verificar.sql` comprueba esos permisos y falla si algo quedó abierto. Hay que correrlo después de
  cada cambio de esquema.
- `catalogo.vitrina` es lo que se puede mostrar, ya unido y en el orden del árbol. Cada carga la
  rehace con `armar_vitrina()` (unos 2 segundos) y la cambia de un golpe.

El historial de precios (`precios_historial`) queda para la fase de alertas.

## Cómo se llena

Un proceso aparte, fuera de la web (`scripts/catalogo/`), que:

1. **Enumera el catálogo de cada tienda.**
   - VTEX (Éxito, Carulla, Jumbo, Olímpica, D1, Easy): pagina `products/search` con
     `_from`/`_to`. VTEX no pasa de `_from=2500`, así que la tienda se divide por rangos
     de precio hasta que cada uno quepa. El encabezado `resources` da
     el total, así que sabemos si la copia está completa.
   - Algolia (Alkosto, Ktronix): la llave pública no deja navegar el índice y cada consulta da
     1.000 resultados como máximo, así que también se divide por rangos de precio.
   - Falabella: no tiene API pública. Se recorren sus páginas de categoría, que traen los
     productos en `__NEXT_DATA__`, con el filtro de vendedor.
2. **Normaliza y une.** Si el producto tiene un EAN válido, se une por EAN. Las tiendas
   también ponen códigos internos en ese campo, por eso se exige el dígito de control. Sin
   EAN válido, cada oferta queda como producto aparte; unir por nombre y tamaño está
   pendiente para la fase 2.
3. **Actualiza precios.** Una pasada completa por noche y una de precios cada hora sobre
   las ofertas activas. Las que llevan 3 días sin aparecer se marcan
   `activa = false`: cada pasada se salta unas pocas al azar.
4. **Limita la carga.** Pausa entre peticiones y un máximo de peticiones por tienda y por
   hora. Ya vimos que las tiendas bloquean por IP (ver AGENTS.md).

## Cómo lo lee la web

- Búsqueda principal: texto completo en español sin tildes, sobre `productos` + `ofertas`
  + `precios`:
  `to_tsvector('spanish', unaccent(nombre)) @@ plainto_tsquery('spanish', unaccent($1))`.
- Si no hay resultados, respaldo para errores de tipeo:
  `word_similarity($1, nombre) >= 0.4`. Es más amplio: trae falsos positivos, por eso solo
  se usa como segunda opción.
- El filtro actual (todas las palabras, sustantivo principal en categorías) se conserva
  como lógica de ranking, no como límite de cuántos productos se traen.
- La consulta en vivo queda como respaldo si el catálogo no tiene un producto.

### Resultados de la fase 0 (base local, Postgres 17)

- El esquema se aplicó sin errores. Pasan las pruebas de duplicados de `(tienda, sku)` y de
  EAN, la validación de `motor`, el borrado en cascada de precios y `set null` en productos.
- `similarity()` con `%` no sirve para consultas de varias palabras: con «leche entra»
  solo encontró 1 de 2 productos de leche.
- `word_similarity` con `<%` y umbral por defecto no devolvió nada; con 0.4 sí.
- Texto completo en español con `unaccent` encontró «leche entera» (2 productos, sin
  «deslactosada», correcto) y no mostró falsos positivos.
- Pendiente: un índice de texto completo necesita una función `unaccent` inmutable para
  poder crearse. No se creó en la fase 0.

### Resultados de la fase 1 (Jumbo, Bogotá, 2026-12-22)

```bash
node scripts/catalogo/sync-vtex.mjs <tienda> <carpeta>  # copia la tienda a archivos
node scripts/catalogo/cargar-local.mjs <carpeta>        # los carga en la base local
```

- Jumbo informa 46.795 productos y se copiaron 46.745. Los 50 que faltan son una sola
  página que respondió error 500; pedida después, trae justo esos 50. El script ahora
  reintenta esas páginas al final (probado con una tienda simulada, no con otra pasada real).
- 987 peticiones en 9 minutos, 2 a la vez y con pausa. Ningún bloqueo.
- 55.501 referencias (SKU), de las que 31.012 están disponibles en Bogotá. La carga tarda
  unos 2 segundos y la base ocupa 79 MB.
- Productos de Jumbo disponibles en Bogotá, catálogo frente a la web publicada:

| Búsqueda | Catálogo | Web hoy |
|---|---|---|
| leche | 232 | 39 |
| arroz | 114 | 33 |
| shampoo | 247 | 39 |
| galletas | 338 | 32 |
| vino tinto | 130 | 30 |
| detergente | 115 | 33 |
| leche entera | 28 | 27 |

- El catálogo cuenta todo título que contenga las palabras («arroz» incluye galletas de
  arroz), así que hace falta ordenar por relevancia al leerlo.
- Pendiente: cantidad y formato quedan vacíos.

### Resultados de la fase 2: Olímpica (Bogotá, 2026-12-23)

- 46.851 de 46.961 productos (99,77 %), 57.732 referencias, 38.323 disponibles en Bogotá.
  986 peticiones en 11 minutos y medio, sin bloqueos.
- Los 110 que faltan no son un error de red: al cambiar de página, VTEX repite unos
  productos y se salta otros, con cualquier orden. Por eso una pasada cuenta como completa
  desde 99,5 % y una oferta solo se retira tras 3 días sin aparecer.
- 13.182 productos están en Jumbo y en Olímpica, unidos por código de barras; 8.573 tienen
  todas sus ofertas disponibles en ambas. En una muestra de 18, los 18 son el mismo
  producto. Solo 2 difieren más de 5 veces en precio.
- Referencias disponibles en Bogotá, catálogo frente a la web publicada:

| Búsqueda | Olímpica: catálogo | Olímpica: web |
|---|---|---|
| leche | 242 | 31 |
| shampoo | 238 | 27 |
| galletas | 198 | 34 |
| vino tinto | 124 | 14 |
| arroz | 97 | 29 |
| detergente | 37 | 11 |
| leche entera | 30 | 25 |

- Por resolver antes de que la web lea del catálogo: Olímpica vende 5 verduras por kilo y
  por unidad con el mismo enlace (un limón a $110, el kilo a $6.400), y publica algún
  precio absurdo (una lata de maíz a $100.000).

### Resultados de la fase 2: Éxito (Bogotá, 2026-12-23)

- Éxito informa 1.055.051 productos: 768.692 sin precio, unos 243.000 de vendedores
  externos y 43.211 que vende directamente. **Se copian solo los propios** (`filtro` en
  `tiendas.mjs`). Traer los externos serían unas seis veces más peticiones, cerca de dos
  horas al ritmo actual.
- 43.146 de 43.211 productos (99,85 %), 77.997 referencias, 55.056 disponibles en Bogotá.
  944 peticiones en 19 minutos y medio, sin fallos ni bloqueos.
- Con las tres tiendas: 21.943 productos están en dos o más, y 7.414 en las tres.
  Disponibles hoy en Bogotá: 15.089 en dos o más, 3.799 en las tres. En una muestra de 16
  presentes en las tres, el producto coincide; en algunos la tienda escribe otro peso (un
  yogur de 141,5 ml frente a 150 g). Solo 5 difieren más de 5 veces en precio, y dos de
  esos parecen un código de barras mal puesto por la tienda.
- Referencias disponibles en Bogotá. La última columna dice cuántas de las que hoy muestra
  la web son de Éxito mismo; el resto son de vendedores externos o no llegaron a la copia:

| Búsqueda | Catálogo | Web | Web, propias de Éxito |
|---|---|---|---|
| leche | 293 | 20 | 10 |
| shampoo | 267 | 36 | 2 |
| galletas | 285 | 30 | 22 |
| arroz | 180 | 34 | 28 |
| detergente | 127 | 38 | 26 |
| televisor | 243 | 35 | 2 |
| leche entera | 40 | 36 | 36 |

### Resultados de la fase 2: Carulla (Bogotá, 2026-12-27)

- Informa 970.227 productos y vende directamente 44.152. Como en Éxito, se copian solo los
  propios: 44.152 de 44.152, en 952 peticiones y 12 minutos y medio, sin fallos. Son
  106.339 referencias, 66.167 disponibles en Bogotá.
- Con las cuatro tiendas copiadas el mismo día (de Olímpica faltó refrescar lo que vale más
  de $421.709), 49.128 productos disponibles están en dos o más tiendas, pero la mayoría
  son Éxito y Carulla, que son del mismo grupo. **Entre cadenas distintas son 14.630.**
- Éxito y Carulla comparten 41.485 productos disponibles: 30.981 al mismo precio, 9.057 más
  caros en Carulla y 1.447 más baratos en Carulla.
- 28 productos difieren más de 5 veces en precio (medido antes de refrescar Jumbo); en 26
  Éxito los tiene a $1.000 o $2.000 y los que se miraron son de Halloween o Navidad.
  Parecen saldos reales, así que un filtro de precios absurdos no debe descartarlos sin más.
- Referencias disponibles, catálogo frente a la web publicada: vino tinto 386 / 39, galletas
  238 / 27, televisor 236 / 25, leche 209 / 29, shampoo 136 / 29, arroz 103 / 28,
  detergente 69 / 23, leche entera 33 / 30.

### Categorías de TaxCo (Jumbo, Olímpica, Éxito y Carulla, 2026-12-27)

```bash
node scripts/catalogo/sync-vtex.mjs <tienda> <carpeta>  # ahora deja también categorias-tienda.csv
node scripts/catalogo/repartir.mjs <carpeta>            # deja categorias-taxco.csv
```

- La categoría de la tienda fija la sección (`taxonomia/mapeo-<tienda>-taxco.csv`) y el título
  baja a la subsección o a la hoja (`scripts/catalogo/reparto.mjs`). Ante la duda, el producto
  se queda en la sección.
- `cargar-local.mjs` guarda esa categoría en `ofertas.categoria_id` y llena la tabla `categorias`.
  `productos.categoria_id` toma la mejor de sus tiendas: antes una hoja que una sección, y entre
  iguales la que repiten más tiendas.
- En la base local hay 126.263 productos disponibles en Bogotá: 53 % en una hoja, 39 % en una
  sección y 8 % sin ubicar. Tienen productos 958 de las 2.656 hojas; 739 tienen 3 o más, y 675
  tienen productos de dos o más tiendas.
- Cuando dos cadenas distintas llevan el mismo producto a una hoja, coinciden en el 85 %
  (6.217 de 7.342; Éxito y Carulla cuentan como una).
- Precisión: en una muestra al azar de 100 productos, unos 5 estaban mal ubicados. Es una
  revisión a ojo, no una medición exacta.
- Carulla: 44.152 productos propios de 970.227 (`filtro`, igual que Éxito). Copia completa.
- Carulla y Olímpica respondieron 500 en la primera página de un rango grande y la copia se
  detenía; ahora el rango se divide y sigue.

### Resultados: D1, Easy, Alkosto, Ktronix y Falabella (Bogotá, 2026-12-27)

```bash
node scripts/catalogo/sync-vtex.mjs <d1|easy> <carpeta>
node scripts/catalogo/sync-algolia.mjs <alkosto|ktronix> <carpeta>
node scripts/catalogo/sync-falabella.mjs falabella <carpeta>
node scripts/catalogo/cargar-local.mjs <carpeta> <contenedor>   # la tienda, sin categorías
node scripts/catalogo/mapear.mjs <carpeta> <contenedor>         # propone taxonomia/mapeo-<tienda>-taxco.csv
node scripts/catalogo/repartir.mjs <carpeta>                    # después de revisar el mapeo
node scripts/catalogo/cargar-local.mjs <carpeta> <contenedor>   # ahora con categorías
```

Los conectores y los mapeos de D1 (126 categorías), Easy (607), Alkosto (271) y Ktronix (161) están
revisados. **D1 se copia en el VPS desde el 30 de diciembre de 2026**: publica 2.002 productos en todo el país
y 1.272 disponibles para el código postal de Bogotá que consultamos (11001). **Las otras cuatro todavía no**, así que la web las busca en vivo.
Falta, en este orden:

1. ~~Leer los términos de uso de las cinco.~~ César confirmó el 29 de diciembre de 2026 que ya hay permiso de todas las tiendas.
2. Crear `taxonomia/mapeo-falabella-taxco.csv`: sin él, `repartir.mjs` falla con Falabella.
3. Que `vps/copiar.sh` use el guion de cada tienda (hoy solo `sync-vtex.mjs`) y `vps/empaquetar.sh`
   incluya `sync-algolia.mjs` y `sync-falabella.mjs`.
4. Medir cuánto crece la base, instalar el paquete y agregar las tiendas a `TIENDAS_COPIADAS`.

- **Easy** tiene 18.288 fichas sin precio. No caben en una consulta y no sirven para comparar, así
  que se copia solo lo que tiene precio (`soloConPrecio`).
- **Alkosto y Ktronix** son del mismo grupo: todo lo que copiamos de Ktronix también está en
  Alkosto. **Easy y Jumbo** también lo son: comparten 7.872 productos y 6.424 cuestan lo mismo.
- **Falabella** no publica códigos de barras. Sus productos salen en las categorías, pero como
  tarjeta aparte, sin compararse con el mismo producto de otra tienda. Se copia solo lo que vende
  Falabella, igual que en Éxito y Carulla. TaxCo salió de su árbol, así que sus categorías se
  ubican nombre por nombre.
- `mapear.mjs` propone la sección de cada categoría y se revisa a mano. No pisa lo revisado.
- Jumbo publica garantías como «6M Ge Tv Plasma Lcd Led 1 Hasta 800.000»: salían de primeras en
  Televisores. `esServicio` ya las reconoce.

### Páginas de categoría desde el catálogo (en producción desde el 2026-12-29)

```bash
docker start catalogo-fase0
# Una vez, si la base local se hizo con las tablas en public:
docker exec catalogo-fase0 psql -U postgres -c "create role anon" -c "create role authenticated" -c "create role service_role"
cat scripts/catalogo/{mover-a-esquema,esquema,plp,verificar}.sql | docker exec -i catalogo-fase0 psql -U postgres -v ON_ERROR_STOP=1
# Siempre:
node scripts/catalogo/servir-local.mjs                                     # puente a la base local
CATALOGO_URL=http://127.0.0.1:54399 npm run dev
```

- **Encender en producción:** en Hostinger, agregar la variable `CATALOGO` con el valor `activado` y
  reiniciar la aplicación. Usa las `SUPABASE_URL` y `SUPABASE_ANON_KEY` que ya están ahí. **Apagar:**
  borrar la variable y reiniciar. Agregarla a mano en el panel: la API de Hostinger reemplaza todas.
- La web llama a la función `catalogo_plp` por HTTPS, como cualquier función de Supabase.
- `catalogo_tienda` da los productos de una sola tienda para [sus páginas](funciones/tiendas.md). Necesita las columnas
  `en_tiendas` y `otra_min` de la vitrina: al instalar `plp.sql` se rehace la vitrina. Instálala antes de publicar la web.
  `servir-local.mjs` imita esa API sobre la base de prueba (`CATALOGO_URL`, solo para local).
- Si está apagado, si el catálogo no responde, si la categoría tiene menos de 12 ofertas copiadas o si
  la ciudad no es Bogotá, la página sigue como antes: precios guardados o búsqueda en vivo.
- Revisión antes de encender (2026-12-28, 48 categorías al azar frente a la web): iguala o mejora casi
  todas. Donde muestra menos suele ser porque la búsqueda colaba otra cosa (protectores de almohada en
  «Protectores de madera»). En «Baldes y escurridores» sí baja, de 40 a 13.
- Una tarjeta por producto, con la tienda más barata y el precio de las demás. Filtros, orden y
  páginas se resuelven en la base (`/api/categoria`): 0,1 s en una hoja y 0,3 s en Moda (25.169).
- Easy, Alkosto, Ktronix y Falabella se buscan en vivo (10 min en memoria) y se unen por
  código de barras. Si tardan más de 1,5 s la página sale sin ellas y el navegador las suma.
- El árbol antepone la sección a 684 términos de búsqueda («semillas arroz») y las tiendas no
  titulan así. `consultaLimpia` la quita en 639, para el catálogo y para la búsqueda en vivo; en
  45 se queda porque dice para quién es («mujer brasieres»). Medido con 40 categorías al azar en
  las cuatro tiendas copiadas: de 36 productos correctos a más de 600.
- **Memoria:** cada respuesta se guarda 10 minutos y las visitas simultáneas a la misma página esperan
  una sola consulta. Tras un fallo, la web deja descansar la base 15 segundos y sigue como siempre.
- **Datos viejos:** solo salen las tiendas con una copia completa de los últimos 3 días. La que se
  atrasa vuelve a buscarse en vivo; si se atrasan todas, la página funciona como sin catálogo.
- **Ofertas que faltan:** la web solo muestra lo que salió en la última copia completa de cada tienda. Lo
  que falta se conserva 3 días por si vuelve, pero no se enseña: de 283 revisadas el 29 de diciembre de
  2026, 260 estaban agotadas o ya no existían.
- **Precios que no se muestran** (la base los conserva): el que cuesta 10 veces o más que el mismo código
  de barras en otra oferta (51 ofertas; queda el barato, que suele ser un saldo real) y las verduras por
  unidad de Olímpica cuando el mismo enlace vende el kilo (65).
- **Medido** en un contenedor de 1 núcleo y 1 GB: Moda pasó de 345 a 99 ms y el promedio de las páginas
  probadas, de 112 a 5 ms. Con 10 consultas a la vez a secciones grandes, 0,47 s cada una. La respuesta es
  igual a la de la consulta anterior en 456 comparaciones de categorías y filtros.
- **Fila de a dos:** la web manda como máximo 2 consultas a la vez a la base. Con 10 consultas directas a
  Moda, Supabase las cortó todas a los 3 s; de a dos salen todas. La base rinde más así (20 por segundo
  frente a 9 con 10 a la vez).
- **En el VPS desde el 2026-12-27** (hora de Colombia), apagado para la web: 4 tiendas, 202.099 productos,
  299.572 ofertas y 174.942 filas en la vitrina, iguales a las locales. La base pasó de 20 a 285 MB. Por la
  API pública, Arroz tarda 0,03 s y Moda entre 0,3 y 0,6 s; las tablas no se pueden leer ni cambiar.
  Los archivos de la carga están en `/opt/catalogo/carga-inicial/`.
- Para deshacer la carga: `drop function public.catalogo_plp, public.catalogo_tienda, public.catalogo_sitemap; drop schema catalogo cascade;`.
- Pendiente para publicar: ver la sección siguiente.

### Copia diaria en el VPS

Vive en `/opt/catalogo/` y corre a la 1:30 a. m. de Colombia (06:30 UTC), antes de las búsquedas
guardadas de las 4. Copia las cuatro tiendas de a dos, cada una al mismo ritmo de siempre.

```bash
# Instalar o actualizar. Publicar en main NO actualiza el VPS: repetir al cambiar guiones o mapeos.
scripts/catalogo/vps/empaquetar.sh /tmp/catalogo-vps.tar.gz && scp /tmp/catalogo-vps.tar.gz vps-fala:/opt/catalogo/paquete.tar.gz
ssh vps-fala 'cd /opt/catalogo && tar --no-same-owner -xzf paquete.tar.gz && cp catalogo.{service,timer} /etc/systemd/system/ && systemctl daemon-reload && systemctl enable --now catalogo.timer'

ssh vps-fala journalctl -u catalogo --since today      # qué pasó anoche
ssh vps-fala /opt/catalogo/copiar.sh --ensayo jumbo    # copiar una tienda sin guardar
ssh vps-fala systemctl disable --now catalogo.timer    # apagarla
```

- Primera pasada completa el 2026-12-28 (02:45 UTC, lanzada a mano): las cuatro tiendas completas en 30
  minutos, unas 3.900 peticiones y ningún bloqueo. La base quedó en 340 MB.
- **Productos mal ubicados por la tienda:** en celulares, televisores, portátiles, monitores, tablets, neveras
  y lavado se saca lo que cuesta menos del 15 % de la mediana y no empieza por el nombre del aparato
  (`colados` en `reparto.mjs`). Jumbo tenía una botella en «Celulares», y salía de primera.
- El contenedor que consulta las tiendas no tiene claves ni acceso a la base: medio núcleo y 768 MB.
- Una tienda que falla no detiene a las otras. Si bloquea (403 o 429) su copia para en el acto.
- Una copia incompleta actualiza lo que alcanzó a ver y no retira nada. Si trae menos del 70 % de las
  referencias de la última completa, no se guarda.
- Si algo queda incompleto, `systemctl status catalogo` aparece como fallido y el detalle queda en
  `catalogo.sincronizaciones`. Nadie recibe un mensaje: hay que mirarlo.

## Fases

| Fase | Qué se hace | Criterio para avanzar |
|---|---|---|
| 0 | Esquema en una base local de prueba | Migración aplicada y pruebas SQL pasan |
| 1 | Sincronización de Jumbo | Conteo de ofertas igual al `resources` de la tienda |
| 2 | VTEX completo + Algolia | Auditoría de 30 hojas con más ofertas que hoy |
| 3 | La web lee del catálogo | Mismas pruebas de ranking; sin regresiones |
| 4 | Historial de precios y alertas | Idea 3 de la lista anterior |

## Riesgos

- **Volumen y tiempo.** Una pasada completa puede tomar horas por tienda. Es una estimación
  que hay que medir en la fase 1.
- **Términos de uso.** Guardar catálogos completos es más que consultar precios. Conviene
  revisar los términos de cada tienda antes de la fase 2.
- **Precios por ciudad.** VTEX cambia precio y stock según la región. La primera fase solo
  guarda Bogotá.
- **Una sola escritura a la vez.** La migración vive en la rama de la otra sesión; hay que
  coordinar para no pisar sus cambios.

## Estado y pendientes

- Decidido y hecho: la base es el Supabase autoalojado y la web lo usa desde el 2026-12-29.
- Falta decidir si se suman Easy, Alkosto, Ktronix y Falabella. D1 ya se copia.

## PriceSmart (29 de diciembre de 2026)

Se copia con las otras cuatro (`sync-bloomreach.mjs`), solo el club de Salitre, que es el de Bogotá.

- Unos 3.100 productos y 220 peticiones por pasada: primero la tienda entera y luego cada categoría.
- Sus 200 categorías están asignadas a mano en `taxonomia/mapeo-pricesmart-taxco.csv`. Una categoría nueva de la
  tienda queda sin destino hasta agregarla ahí.
- No publica código de barras: cada producto sale en tarjeta aparte, sin compararse con otras tiendas.
- Se instaló con el riesgo ya anotado: sus términos prohíben recopilar información.
- Para quitarla: sacarla de `TIENDAS_COPIADAS` y de `copiar.sh`, y en la base
  `delete from catalogo.sincronizaciones where tienda_id = 'pricesmart';
  delete from catalogo.productos where id in (select producto_id from catalogo.ofertas where tienda_id = 'pricesmart') and ean is null;
  delete from catalogo.ofertas where tienda_id = 'pricesmart'; select catalogo.armar_vitrina();`
