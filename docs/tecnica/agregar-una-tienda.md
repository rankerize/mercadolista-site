# Agregar una tienda

Todo lo que el sitio dice de una tienda está en su ficha: `src/lib/fichasTiendas.ts`.

## Pasos

1. **Traer `main`** (`git pull`) y avisar al equipo: la ficha es un archivo que tocan varios.
2. **Averiguar cómo publica sus precios.**
   - Si usa un sistema que ya tiene conector (los tipos de `Conexion` en la ficha), basta con `conexion`. En VTEX con un solo catálogo para todo el país, añade `regional: false`.
   - Si usa otro sistema, primero hay que escribir su conector en `src/lib/providers/`, sumarlo a `Conexion` en la ficha, a `StoreDef` y a `searchStores` en `src/lib/providers/index.ts`, con su prueba.
3. **Llenar la ficha** copiando la de una tienda parecida.
4. **Correr `npm test`.** `tests/fichasTiendas.test.ts` falla si falta un dato, si la letra no se lee sobre su color, si la ciudad no existe o si el texto está repetido.
5. **Mirarla en el 3001:** inicio con su ciudad, `/tiendas`, su página y una búsqueda.
6. **Anotarla en la bitácora** y en la tabla de [tiendas y conectores](tiendas-y-conectores.md).

## Campos

| Campo | Qué es |
|---|---|
| `id`, `nombre`, `sitio` | El `id` es su dirección (`/tiendas/{id}`): no se cambia después |
| `clase` | `supermercado`, `drogueria`, `tecnologia` u `hogar`. Las búsquedas de mercado y la lista solo usan supermercados |
| `conexion` | Sistema y datos para consultar sus precios. **Nunca una clave privada** |
| `ciudades` | Solo si no vende en todo el país |
| `soloSocios` | Exige membresía: sale el aviso |
| `sinCodigoDeBarras` | No publica el EAN: no se compara el mismo producto con otra tienda |
| `tarjeta` | Nombre de la tarjeta con precio aparte. Leer ese precio se programa en `src/lib/payments.ts` |
| `muestra` | Qué buscar en su muestra diaria, si lo de su clase no le sirve (muebles en Tugó) |
| `sello` | Inicial (una o dos letras) y colores de la marca |
| `resumen` | Una línea para `/llms.txt` |
| `intro`, `consejos`, `pregunta`, `promesa` | Texto propio de su página, revisado por César. Sin precios ni fechas |

## Qué sale solo

- Buscador, comparación por unidad, lista y página de producto, según sus ciudades.
- Fila de tiendas y cantidad en el inicio, pie de página, `/tiendas` y su página.
- Colores en todo el sitio, incluidas las categorías.
- Sitemap, `/llms.txt`, términos y privacidad.

## Qué sigue siendo manual

- **Comparación por código de barras,** si no usa VTEX ni Algolia: agregar su `id` a `POR_CODIGO` (`src/lib/producto.ts`) si su buscador encuentra por código, o a `SOLO_POR_NOMBRE` (`src/lib/enlaceProducto.ts`) si no. Luego, abrir dos de sus productos desde el buscador.
- **Proceso diario del VPS:** hay que volver a compilarlo e instalarlo ([búsquedas guardadas](../BUSQUEDAS.md)). Mientras tanto, y siempre para una tienda que no vende en Bogotá, su página usa una muestra: unas 14 búsquedas, una vez al día (`leerMuestra` en `src/lib/tiendas.ts`). La primera visita después de publicar puede salir sin productos.
- **Destacados del inicio:** la lista es fija (`EN_HOME` en `src/lib/tiendasHome.ts`).
- **Catálogo propio:** copiarla y unir sus categorías ([catálogo](../CATALOGO_PROPIO.md)).
- **Textos sueltos:** `README.md`, `AGENTS.md`, la descripción del inicio para Google y la página de Black Friday.
