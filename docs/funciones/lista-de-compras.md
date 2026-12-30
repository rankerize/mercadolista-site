# Lista de compras

**Ruta:** `/` (pestaña «Lista de compras») · **API:** `POST /api/lista` · **Estado:** publicada

> En «Toda la lista en una sola tienda», al tocar una tienda se ven sus productos y precios.

## Qué hace

Cotiza de 1 a 15 productos y responde dos preguntas: en qué tienda sale mejor toda la lista y dónde está más barato cada producto.

## Cómo funciona

1. Cada producto lleva nombre, marca (opcional), formato y cantidad.
2. `src/lib/shopping.ts` consulta en vivo solo los supermercados (Éxito, Carulla, Jumbo, Olímpica y D1), de dos productos en dos.
3. Busca empaques **del tamaño pedido** (0,5 % de tolerancia). Si una tienda no tiene ninguno, acepta hasta un 10 % de diferencia y lo señala como «tamaño parecido»: si se pide 1.000 ml, uno de 900 ml cuenta. Entre parecidos gana el menor precio por unidad.
4. Si hay precio con tarjeta de la tienda, lo indica.

El resultado se puede exportar a WhatsApp, agrupado por tienda.

## Dónde se guarda

- **Sin sesión:** en el navegador (`localStorage`, clave `comparador-lista`).
- **Con sesión:** también en la cuenta. Ver [listas compartidas](listas-compartidas.md).

También se añaden productos desde los resultados y las categorías, con `src/components/AddToListModal.astro` y `src/scripts/catAddToList.ts`.

## Límites

- 10 cotizaciones por minuto por IP y 50 KB por solicitud.
- No usa los precios guardados de madrugada.

**Pruebas:** `tests/comparador.test.ts`. La cotización completa en el navegador no se probó en la sesión del 27 de diciembre.

La vista por tienda separa las completas (de la más barata a la más cara) de las incompletas, y compara los dos extremos de las completas producto por producto.
