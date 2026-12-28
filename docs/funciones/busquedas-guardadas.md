# Búsquedas guardadas y colecciones

**Rutas:** `/collection`, `/collection/…` · **Estado:** activas en producción desde el 27 de diciembre de 2026

## Qué hace

Cada día a las 4 a. m. el VPS consulta las tiendas y guarda los resultados en Supabase. La web los lee y responde casi al instante. De ahí salen páginas como `/collection/leche-1-litro`.

La guía completa, con comandos del servidor y consultas SQL, es `docs/BUSQUEDAS.md`. Aquí queda el resumen.

> Esa guía todavía dice que la web «no lo usa». Quedó desactualizada: el 28 de diciembre, `/api/buscar?q=leche` respondió con datos guardados a las 4:06 a. m. de ese día.

## Lo esencial

| Tema | Valor |
|---|---|
| Vigencia de lo guardado | 30 horas; después se consulta en vivo |
| Si Supabase no responde | Se consulta en vivo |
| Si las tiendas no responden | Se muestra lo guardado, aunque sea viejo |
| Una búsqueda se vuelve página pública | 3 veces en 2 días distintos, con 4 ofertas de 2 tiendas |

Además hay colecciones fijas, del iPhone 11 al 18, en `src/data/keyword-collections.json`.

## Archivos

| Parte | Archivo |
|---|---|
| Lectura y registro | `src/lib/searchCache.ts` |
| Clave y dirección de cada búsqueda | `src/lib/searchKeys.ts` |
| Tamaños y paquetes | `src/lib/presentation.ts` |
| Productos fijos de cada día | `src/lib/searchSeeds.ts` |
| Proceso del VPS | `scripts/busquedas/actualizar.ts`, `scripts/busquedas/actualizar.sh` |
| Páginas | `src/pages/collection/[slug].astro` |

## Ten en cuenta

**Publicar la web no actualiza el VPS.** Si cambian las reglas de búsqueda, hay que recompilar el proceso y copiarlo.

**Pruebas:** `tests/searchCache.test.ts` y `tests/presentation.test.ts`.
