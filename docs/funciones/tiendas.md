# Páginas de tienda

**Rutas:** `/tiendas`, `/tiendas/{tienda}` (`exito`, `carulla`, `jumbo`, `olimpica`, `d1`, `alkosto`, `ktronix`, `falabella`, `easy`, `megatiendas`, `pricesmart`). Hay una por cada ficha de `src/lib/fichasTiendas.ts`: para sumar otra, sigue [agregar una tienda](../tecnica/agregar-una-tienda.md).

## Qué muestra cada una

- En cuántos productos esa tienda es la más barata, empata o pierde frente a las demás.
- Hasta 12 productos donde es la más barata, con el precio de la siguiente tienda.
- Hasta 12 rebajas, con el precio anterior que anuncia la tienda. D1 no lo publica: ahí sale una selección de su surtido.
- Enlaces a las colecciones donde tiene tres productos o más, y a las otras tiendas.
- Texto, consejos y preguntas propias.

## De dónde salen los datos

De los precios guardados cada día de Bogotá ([búsquedas guardadas](busquedas-guardadas.md)), no del catálogo propio: el catálogo solo copia cuatro tiendas. Abrir estas páginas no consulta a las tiendas, con una excepción: la que no está en lo guardado de Bogotá (Megatiendas, y PriceSmart hasta actualizar el VPS) usa una muestra que se lee una vez al día (`leerMuestra`).

- La lectura pesa unos 7 MB. Se hace una vez por hora y en memoria solo queda el resumen.
- Si la base falla, se muestra lo último que se leyó. Sin nada guardado, la página sale con su texto y sin productos.

## Reglas

- Se compara solo el mismo código de barras y con el precio para cualquier medio de pago.
- Falabella y PriceSmart no publican el código de barras: sus páginas no dicen en qué son más baratas.
- Los precios son de Bogotá o, si la tienda no vende allí, de su primera ciudad. La página dice cuál.
- No se muestran diferencias de más del triple ni descuentos de más del 70 %: suelen ser saldos o errores.
- No se muestran accesorios: se usa el mismo filtro de las colecciones (`isProduct`).
- Se usa el distintivo de color de cada tienda, no su logo, y se aclara que Mercado Lista es independiente.

## Desde dónde se llega

- El pie de página de todo el sitio (`src/components/PieSitio.astro`), que es uno solo, en verde oscuro. Lo que una página quiera añadir va dentro: `<PieSitio><p>Nota</p></PieSitio>`. No lo tienen `/asistente` ni `/alertas`.
- La fila «Comparamos en» del inicio y el menú lateral.

## Dónde está

| Qué | Archivo |
|---|---|
| Ficha y textos de cada tienda | `src/lib/fichasTiendas.ts` |
| Cálculo | `src/lib/tiendas.ts` |
| Páginas | `src/pages/tiendas/` |
| Tarjetas de producto | `src/components/FichasTienda.astro` |
| Sitemap | `scripts/generate-sitemap.mjs` |
| Pruebas | `tests/tiendas.test.ts`, `tests/fichasTiendas.test.ts` |
