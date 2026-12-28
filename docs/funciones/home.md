# Página de inicio

**Ruta:** `/` · **Estado:** publicada (27 de diciembre de 2026)

## Qué hace

Recibe a la persona con el buscador y productos reales comparados entre tiendas. En orden:

| Sección | Qué muestra | Componente |
|---|---|---|
| Portada | Buscador con cuatro pestañas y un producto con su precio en cada tienda | `src/components/HomeDuelo.astro` |
| Mercado básico | 14 básicos (leche, huevos, pan…): la opción más barata de cada tienda | `src/components/HomeBasicos.astro` |
| Categorías | Accesos con foto | `src/components/HomeCategorias.astro` |
| iPhone 18 y por categoría | Celulares, televisores, televisores de 32", portátiles, neveras y lavadoras | `src/components/HomeFichas.astro` |
| Un mismo mercado | Total de 8 productos en cada tienda; se pueden quitar y poner | `src/components/HomeCanasta.astro` |
| Destacados | Hasta 8 productos de cada una de las 9 tiendas | `src/components/HomePortales.astro` |
| Productos por sección | El mismo producto en varias tiendas | `src/components/HomeVitrina.astro` |

La página es `src/pages/index.astro` y su comportamiento está en `src/scripts/app.ts`.

## Cómo se actualizan los precios

No usa base de datos ni tarea programada. `src/lib/copiaDiaria.ts` hace lo siguiente:

1. El servidor arranca con las copias guardadas en `src/data/home-*.json`.
2. Si la copia tiene **más de 24 horas** y alguien visita el home, consulta las tiendas y la reemplaza en memoria.
3. Si la consulta falla, conserva la anterior con su fecha y vuelve a intentar a la media hora.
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

## Cómo cambiarlo

- **Productos comparados:** `src/data/home-productos.json`.
- **Un básico nuevo:** la lista `REGLAS` de `src/lib/basicosHome.ts`.
- **Una categoría nueva:** la lista `VITRINAS` de `src/lib/vitrinasHome.ts`.
- **Renovar las copias iniciales:** `npx vite-node scripts/build-home-precios.ts`.

**Pruebas:** `tests/homePrecios.test.ts`, `tests/portalesHome.test.ts` y `tests/vitrinasHome.test.ts`.

## Límites

- Los precios son siempre de Bogotá, aunque se elija otra ciudad.
- Al reiniciar el servidor se vuelve a las copias iniciales hasta la siguiente renovación.
- Las fotos son de las tiendas o las marcas. Según [el plan del catálogo](../PLAN_CATALOGO_SUPABASE.md), Olímpica prohíbe consultar su sitio con programas, y César informó que ya habló con las tiendas. **Falta guardar esos permisos por escrito**, y que incluyan las fotos.
