# Páginas de tienda y pie de página

**Estado:** publicada · **Dónde:** `/tiendas` y `/tiendas/<id>` (por ejemplo, `/tiendas/exito`)

## Qué muestra

- `/tiendas`: las nueve tiendas que comparamos.
- `/tiendas/<id>`:
  1. Lo más destacado de esa tienda.
  2. El mercado básico: su opción más barata en cada tamaño.
  3. El mismo producto en otras tiendas, primero donde tiene el precio más bajo o lo iguala.

Una sección sin datos no aparece. Si no hay ninguna, la página lo dice y lleva `noindex`. Un `<id>` que no existe responde 404.

## Cómo funciona

- **No consulta nada nuevo:** usa las mismas copias diarias del [inicio](home.md), con su fecha y su ciudad.
- La lógica está en `src/lib/paginaTienda.ts`; las páginas, en `src/pages/tiendas/`, `src/components/TiendaPagina.astro` y `src/components/TiendaLista.astro`.
- Las diez direcciones van en `sitemap-page.xml` (`scripts/generate-sitemap.mjs`).
- Se usan los distintivos de `sellosTienda.ts`, no los logos oficiales: falta el permiso por escrito.

## Pie de página

`src/components/PieSitio.astro` es uno solo para todo el sitio, en verde oscuro, y enlaza cada tienda. Lo que una página quiera añadir va dentro: `<PieSitio><p>Nota</p></PieSitio>`. No lo tienen `/asistente` ni `/alertas`.

## Añadir una tienda

Después de conectarla, inclúyela en `ORDEN` y `VENDE` de `src/lib/paginaTienda.ts`, en `SELLOS` y en el generador del sitemap. `tests/paginaTienda.test.ts` falla si se olvida alguno.

## Límites

- Fuera de Bogotá, Medellín, Cali y Barranquilla se ven los precios de Bogotá.
- Falabella no publica código de barras: solo se compara en el iPhone 18, por modelo.
