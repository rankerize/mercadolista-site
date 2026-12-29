# Página de producto

**Dónde:** `/producto/<nombre>-<código de barras>`, por ejemplo `/producto/cafe-juan-valdez-cumbre-molido-454gr-7707284458406`
**Estado:** en producción desde el 28 de diciembre de 2026.

## Qué hace

Muestra un producto como en una tienda: fotos, precio más bajo, botón de compra, **precio en cada tienda**, características y opciones parecidas. Se puede cambiar de ciudad, agregar a la lista y pedir aviso si baja.

Las fotos se pasan deslizando, arrastrando con el ratón, con las flechas o con las miniaturas de abajo. En computador la foto acompaña al bajar cuando la lista de tiendas es más larga que ella.

## Cómo funciona

1. Toma el código de barras del final de la dirección. El nombre es solo para leerla: si cambia, la página abre igual.
2. Pregunta por ese código en Éxito, Carulla, Jumbo, Olímpica, D1, Easy, Alkosto y Ktronix a la vez.
3. De cada tienda queda una oferta. Primero va lo que vende la propia tienda; lo de un vendedor externo se muestra al final, con su nombre, y no cuenta para «el precio más bajo».
4. Las fotos y las características salen de la tienda que más publique. No se copian las descripciones: son texto de las tiendas.
5. «Otras opciones parecidas» es lo más vendido de la misma sección en una de las tiendas.

La respuesta se guarda 15 minutos en memoria, o 2 si faltó algo.

| Caso | Respuesta |
|---|---|
| Ninguna tienda lo publica | 404 |
| Las tiendas no responden | 503, con botón para reintentar |
| Faltó una tienda | Se muestra lo demás y se dice cuál faltó |
| Agotado en todas | Lo dice, sin botón de compra, y no se indexa |

## Desde dónde se llega

El home, las categorías, la búsqueda y las colecciones, por la foto o el nombre. En las categorías, la búsqueda y las colecciones sirve toda la tarjeta. «Ver en…», «Avísame si baja», «+» y los enlaces a otras tiendas conservan su propia acción.

## Límites

- **Falabella no publica el código de barras**, así que no entra en la comparación. Sus productos llevan directo a la tienda.
- Los códigos internos de una tienda (empiezan por 2 o no pasan el dígito de control) no tienen página: el mismo número es otra cosa en cada una.
- **Tope de consultas:** cada página nueva pregunta a ocho tiendas. Para que los buscadores no hagan que nos bloqueen, hay 10 páginas nuevas por minuto para robots y 60 para personas. Lo ya guardado no cuenta.
- **Mapa del sitio:** `sitemap-productos.xml` solo lleva lo que venden dos o más cadenas distintas. Las demás páginas también se pueden indexar; los buscadores llegan a ellas por los enlaces. Ver [SEO](seo-medicion-y-legal.md).

## Archivos

| Qué | Dónde |
|---|---|
| Página | `src/pages/producto/[slug].astro` |
| Consulta a las tiendas | `src/lib/producto.ts` |
| Dirección de la página | `src/lib/enlaceProducto.ts` |
| Pruebas | `tests/producto.test.ts` |
