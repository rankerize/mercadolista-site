# Página de inicio

**Ruta:** `/` · **Estado:** publicada (27 de diciembre de 2026)

## Qué hace

Recibe a la persona con el buscador y productos reales comparados entre tiendas. En orden:

| Sección | Qué muestra | Componente |
|---|---|---|
| Ofertas del día | Franja con lo que el inicio ya compara y cuesta al menos 5 % menos que en la tienda más cara, primero las mayores rebajas (`src/lib/ofertasHome.ts`). El porcentaje es entre tiendas, no un descuento de la tienda. Con la tienda más barata y cuánto menos cuestan. En celular van debajo del buscador, con el título centrado, y también se mueven solas; se devuelven arrastrando con el dedo | `src/components/HomeOfertas.astro` |
| Portada | Título y buscador con cuatro pestañas, centrados | `src/pages/index.astro` |
| Tiendas | Dos filas en sentidos contrarios con las tiendas de la ciudad elegida (salen de las [fichas](../tecnica/agregar-una-tienda.md)) | `src/components/HomeTiendas.astro` |
| El desayuno perfecto (mercado básico) | 14 básicos, primero los del desayuno (`desayunoPrimero`): la opción más barata de cada tienda | `src/components/HomeBasicos.astro` |
| Fila de categorías | Las 17 categorías grandes en una sola fila, después de los básicos | `src/components/HomeDepartamentos.astro` |
| Categorías | Un carrusel por departamento con sus subcategorías, que avanza solo. Va al final: se ven 5 y un botón muestra los demás. Se eligen en `src/lib/categoriasHome.ts`; la foto se guarda con `node scripts/foto-categoria.mjs <departamento/ruta> <foto>` | `src/components/HomeCategorias.astro` |
| Ofertas de la semana | Carrusel lento con hasta 10: la mejor de cada tienda frente a las demás y, si no completan, las siguientes. Usa lo que el inicio ya compara y los destacados que otra tienda también vende; se renueva a diario. Descarta diferencias de más del triple. Puede repetir productos de «Ofertas del día» (`mejoresPorTienda` en `src/lib/ofertasHome.ts`) | `src/components/HomeSemana.astro` |
| Para mis Peluditos | Al final: hasta 16 productos de mascotas que venden dos o más cadenas, con la mayor diferencia primero y turnando perros, gatos y lo demás. Sale del [catálogo propio](../CATALOGO_PROPIO.md), solo precios de Bogotá; sin catálogo no aparece | `src/components/HomePeluditos.astro`, `src/lib/peluditosHome.ts` |
| Filas deslizables | Básicos, iPhone, celulares y destacados de cada tienda van en una sola fila, con flechas, arrastrando o con el dedo | `src/components/Fila.astro` |
| iPhone 18 y «Explora tecnología y electrodomésticos» | El título del iPhone lleva a `/collection/iphone-18`. Seis categorías con foto que cambian los productos, y un botón hacia la categoría completa | `src/components/HomeFichas.astro` |
| Un mismo mercado | Total de 8 productos en cada tienda; se pueden quitar y poner | `src/components/HomeCanasta.astro` |
| Destacados | Hasta 8 productos de cada una de las 9 tiendas | `src/components/HomePortales.astro` |
| El mismo producto, distinto precio | La tienda más barata, la más cara y el ahorro en pesos. Reemplazó la línea de puntos, que no se entendía | `src/components/HomeVitrina.astro` |

La página es `src/pages/index.astro` y su comportamiento está en `src/scripts/app.ts`.

## Cómo se actualizan los precios

Salvo «Para mis Peluditos», que lee el catálogo propio y guarda la respuesta 6 horas, no usa base de datos ni tarea programada. `src/lib/copiaDiaria.ts` hace lo siguiente:

1. El servidor arranca con las copias guardadas en `src/data/home-*.json`: cuatro archivos para Bogotá y uno por cada ciudad adicional.
2. Si la copia **no es de hoy** (hora de Bogotá), consulta las tiendas y la reemplaza en memoria. Lo hace al empezar el día en las ciudades visitadas en los últimos dos días, o con la primera visita. Una vez al día por ciudad.
3. Si la consulta falla, conserva la anterior con su fecha y vuelve a intentar a los diez minutos.
4. Si pasan **7 días** sin poder renovarla, la sección se oculta.

Las cuatro renovaciones van **una tras otra**. Todas a la vez hacían que las tiendas respondieran con error 500 ([ERR-009](../BITACORA_DE_ERRORES.md)).

| Datos | Lógica | Copia inicial |
|---|---|---|
| Comparaciones y canasta | `src/lib/homePrecios.ts`, `src/lib/canastaHome.ts` | `src/data/home-precios.json` |
| Destacados | `src/lib/portalesHome.ts` | `src/data/home-portales.json` |
| Categorías e iPhone 18 | `src/lib/vitrinasHome.ts` | `src/data/home-vitrinas.json` |
| Básicos | `src/lib/basicosHome.ts` | `src/data/home-basicos.json` |

## Reglas

- Se compara por **código de barras**. Dos excepciones: los básicos comparan tipo y tamaño, aunque cambie la marca, y el iPhone 18 compara modelo y capacidad.
- Solo cuenta lo que vende la propia tienda, no los vendedores externos.
- La foto de cada producto comparado se renueva con el precio, porque las tiendas cambian su dirección.
- No se copian banners ni porcentajes de descuento de las tiendas.
- Quedan fuera licores, bolsas, domicilios y combos.
- «Destacado» es la oferta en Alkosto y Ktronix, la colección de portada en Falabella y lo más vendido en las demás.

## Carruseles de la portada

Se mueven solo con `transform` en CSS; las reglas comunes están en `HomeTiendas.astro` (`.carrusel`). Siempre se mueven, por decisión de César: sin botón de pausa y sin detenerse con el ratón. Solo paran mientras se arrastran o se recorren con el teclado. Las ofertas se devuelven o adelantan arrastrando o con dos dedos en el panel táctil; al soltar siguen solas. No llevan flechas, por decisión de César (2026-12-30); las categorías sí. Con «reducir movimiento» quedan quietos y se deslizan. Las copias que cierran la vuelta llevan `aria-hidden` y `tabindex="-1"`.

## Distintivos de tienda

Cada tienda se reconoce por su inicial con los colores de su marca (`src/components/SelloTienda.astro`). Los colores están en `src/lib/sellosTienda.ts` y salieron del ícono de cada sitio.

- No se usan los logos: son marcas registradas y falta el permiso por escrito.
- El nombre de la tienda va siempre al lado; el distintivo solo ayuda a encontrarla.
- En la portada, tocar una tienda abre [su página](tiendas.md).
- La página de producto usa los mismos: en el botón de comprar, la lista de tiendas y las opciones parecidas.
- No se muestra historial de precios: el home no lo guarda, y uno de ejemplo engañaría.

## Ciudad

- El menú de todas las páginas muestra la ciudad y abre una ventana para cambiarla (`CiudadModal.astro`).
- En la primera visita la ventana se abre sola, **solo en el inicio**. En las demás páginas no, porque Google penaliza las ventanas que tapan una página al llegar desde sus resultados.
- Se guarda en `localStorage` como `comparador-ciudad`; se lee y se escribe siempre con `src/scripts/ciudad.ts`, que avisa a la página con el evento `ciudad`.
- Una ciudad escrita en la dirección (`?ciudad=cali`) manda sobre la guardada.
- También se copia en la cookie `ciudad`, para que el servidor arme el inicio con esos precios. Al cambiarla en el inicio la página se recarga, salvo que haya una búsqueda o una lista a medias.
- **Bogotá, Medellín, Cali y Barranquilla** tienen precios propios en el inicio (`src/lib/ciudadesHome.ts`). En las demás se ven los de Bogotá y un aviso lo dice.
- Cada ciudad se renueva por separado, y solo si alguien la visita. Alkosto, Ktronix y Falabella se consultan sin ciudad.

## Portada en celular

Hasta 680 px de ancho hay un solo buscador y el ahorro se ve sin bajar:

- La ciudad se elige en el menú y el buscador del menú se oculta; vuelve a salir, flotando, al bajar más allá del principal.
- Dos pestañas: «Un producto» y «Lista de compras». «Por unidad» e «Internacional» se abren desde los atajos y aparecen como pestaña solo mientras se usan.
- La tarjeta de comparación muestra los precios de todas las tiendas en una fila.
- «Un mismo mercado, cuatro totales» cabe en una pantalla: productos en dos filas, cada tienda en una línea con su barra y el ahorro al lado del botón.
- Las tarjetas de producto miden entre 154 y 190 px de ancho, según la pantalla, y siempre se asoma la siguiente.
- Las categorías se ven como círculos de 72 px, en la fila corta y en los carruseles del final.

## Letra y espacio

Una sola escala para las secciones de productos, definida en `src/pages/index.astro`: `--t-chica` (13 px), `--t-base` (15), `--t-precio` (22), `--t-titulo` (28) y `--t-portada` (46). En celular bajan las tres últimas. Pesos: 400, 500 y 600.

- Si algo necesita destacar, usa un tamaño de la escala; no se inventa otro.
- El precio más bajo va una vez por tarjeta (en la portada se repite en su fila), y las demás tiendas debajo en gris.
- Dos bloques oscuros en toda la página: la canasta y el pie.
- Fondo `#f3f8f5` (verde muy claro) con tarjetas blancas, igual en el inicio, las categorías, la búsqueda y la página de producto.

## Cómo cambiarlo

- **Una tienda nueva:** su letra y sus colores en `src/lib/sellosTienda.ts`.
- **Productos comparados:** `src/data/home-productos.json`.
- **Un básico nuevo:** la lista `REGLAS` de `src/lib/basicosHome.ts`.
- **Una categoría nueva:** la lista `VITRINAS` de `src/lib/vitrinasHome.ts`.
- **Renovar las copias iniciales:** `npx vite-node scripts/build-home-precios.ts`, o con el nombre de una ciudad para renovar solo esa.
- **Una ciudad nueva:** su código en `CIUDADES_HOME` de `src/lib/ciudadesHome.ts` y su archivo `src/data/home-<ciudad>.json`. Antes, comprueba que las tiendas la atienden.

**Pruebas:** `tests/homePrecios.test.ts`, `tests/portalesHome.test.ts`, `tests/ciudadesHome.test.ts`, `tests/peluditosHome.test.ts` y `tests/vitrinasHome.test.ts`.

## Límites

- Ocho de las doce ciudades todavía ven los precios destacados de Bogotá.
- En Cali, Carulla y Olímpica publican menos productos, así que hay menos comparaciones.
- Al reiniciar el servidor se vuelve a las copias iniciales hasta la siguiente renovación.
- Las fotos son de las tiendas o las marcas. Según [el plan del catálogo](../PLAN_CATALOGO_SUPABASE.md), Olímpica prohíbe consultar su sitio con programas, y César informó que ya habló con las tiendas. **Falta guardar esos permisos por escrito**, y que incluyan las fotos.
