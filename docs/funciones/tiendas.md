# Páginas de tienda

**Rutas:** `/tiendas`, `/tiendas/{tienda}`, `/tiendas/{tienda}/{categoría}` (`exito`, `carulla`, `jumbo`, `olimpica`, `d1`, `alkosto`, `ktronix`, `falabella`, `easy`, `megatiendas`, `pricesmart`). Hay una por cada ficha de `src/lib/fichasTiendas.ts`: para sumar otra, sigue [agregar una tienda](../tecnica/agregar-una-tienda.md).

## Qué muestra cada una

Es un listado como el de las categorías (`PlpView` con `esTienda`), pero con los productos de una sola tienda:

- Categorías arriba, en la huincha, y en el filtro lateral, con cuántos productos hay en cada una. Al entrar en una salen sus subcategorías; en la última, sus hermanas.
- Filtros de marca, precio y descuento, orden y páginas de 20 productos (`?pagina=2`).
- El precio de esa tienda y, debajo, el del mismo producto en las otras.
- Orden inicial «Donde más ahorras»: primero donde la tienda es la más barata; entre esos, lo que venden más tiendas.
- En la primera página, texto, consejos y preguntas propias.

La primera página y las siguientes, hasta la 50, están abiertas a Google. Las de categoría (`/tiendas/olimpica/alimentos-y-bebidas`) son `noindex, follow` y sus enlaces `nofollow`: son para navegar. Abrirlas a Google es una decisión pendiente.

## De dónde salen los datos

| Tienda | Fuente | Categorías |
|---|---|---|
| Éxito, Carulla, Jumbo y Olímpica | Catálogo propio, completo: `public.catalogo_tienda` ([catálogo](../CATALOGO_PROPIO.md)) | El árbol del sitio |
| Megatiendas, y cualquiera que no esté en los precios guardados de Bogotá | Una muestra de su ciudad: unas 14 búsquedas, una vez al día (`leerMuestra`) | Los temas de la muestra |
| Las demás | Precios guardados cada día ([búsquedas guardadas](busquedas-guardadas.md)): una parte de su surtido | Los temas guardados con tres productos o más: «Leche», «Arroz» |

Los precios son de Bogotá o, si la tienda no vende allí, de su primera ciudad. Salvo la muestra diaria, abrir estas páginas no consulta a las tiendas. Si el catálogo falla, está apagado o no tiene la función instalada, las cuatro primeras también usan los precios guardados.

Sobre los precios guardados:

- La lectura pesa unos 7 MB. Se hace una vez por hora y en memoria solo queda el resumen.
- Si la base falla, se muestra lo último que se leyó. Sin nada guardado, la página avisa que no hay productos por ahora.
- **En desarrollo** no salen productos si `.env` no tiene `SUPABASE_URL` y `SUPABASE_ANON_KEY` (y `CATALOGO=activado` para el catálogo).

## Reglas

- Se compara solo el mismo código de barras y con el precio para cualquier medio de pago.
- Falabella y PriceSmart no publican el código de barras: sus páginas no dicen en qué son más baratas.
- Una diferencia de más del triple no cuenta como ahorro, y en los precios guardados no se muestran descuentos de más del 70 %: suelen ser saldos o errores.
- En los precios guardados no se muestran accesorios: se usa el mismo filtro de las colecciones (`isProduct`).
- Se usa el distintivo de color de cada tienda, no su logo, y se aclara que Mercado Lista es independiente.

## Desde dónde se llega

- El pie de página de todo el sitio (`src/components/PieSitio.astro`), que es uno solo, en verde oscuro. Lo que una página quiera añadir va dentro: `<PieSitio><p>Nota</p></PieSitio>`. No lo tienen `/asistente` ni `/alertas`.
- La fila «Comparamos en» del inicio y el menú lateral.

## Dónde está

| Qué | Archivo |
|---|---|
| Ficha y textos de cada tienda | `src/lib/fichasTiendas.ts` |
| Cálculo | `src/lib/tiendas.ts` |
| Productos, filtros y categorías | `src/lib/tiendaPlp.ts`, `/api/tienda` |
| Consulta al catálogo | `public.catalogo_tienda`, en `scripts/catalogo/plp.sql` |
| Páginas | `src/pages/tiendas/` |
| Listado | `src/components/PlpView.astro` |
| Sitemap | `scripts/generate-sitemap.mjs` |
| Pruebas | `tests/tiendas.test.ts`, `tests/tiendaPlp.test.ts`, `tests/fichasTiendas.test.ts` |
