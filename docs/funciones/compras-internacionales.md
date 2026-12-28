# Compras internacionales

**Ruta:** `/` (pestaña «Internacional») · **API:** `GET /api/internacional` · **Estado:** publicada

## Qué hace

Compara un producto en Amazon, eBay y AliExpress, en pesos, con el costo de envío a Colombia cuando la tienda lo publica.

## Cómo funciona

`src/lib/international/index.ts` lee las páginas de resultados de las tres tiendas y extrae nombre, precio, foto y envío. Si una falla, se muestran las otras.

## Límites

- 20 búsquedas por minuto por IP; hasta 15 segundos de espera por tienda.
- Lee páginas web, no una API: **si una tienda cambia su diseño, puede dejar de dar resultados**.
- No calcula impuestos ni aranceles.

**Si deja de traer productos:** revisar `parseAmazon`, `parseEbay` o `parseAliexpress`.
