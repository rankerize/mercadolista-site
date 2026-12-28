# Compra por unidad

**Ruta:** `/` (pestaña «Por unidad») · **API:** `GET /api/unidad` · **Estado:** publicada

## Qué hace

Ordena las ofertas por lo que cuesta cada gramo, mililitro o unidad. Así se ve si el empaque grande de verdad sale mejor.

Se puede filtrar por unidad de medida, categoría y cantidad mínima.

## Cómo funciona

1. Consulta las tiendas **en vivo**; no usa lo guardado.
2. `src/lib/normalize.ts` (`saleMeasure`) lee el contenido en el nombre del producto.
3. `src/lib/units.ts` calcula el precio por unidad y ordena.

## Parámetros

| Parámetro | Valores |
|---|---|
| `q` | Producto, mínimo 2 letras |
| `ciudad` | Id de `src/lib/cities.ts`; por defecto `bogota` |
| `unidad` | `todas`, `gramos`, `mililitros`, `unidades` |
| `categoria` | `todas` o un id de `src/lib/catalog.ts` |
| `minimo` | Cantidad mínima; solo cuenta si se eligió una unidad |

## Límites

- 30 consultas por minuto por IP.
- Si el nombre no trae el contenido, no se puede calcular el precio por unidad.

**Pruebas:** `tests/comparador.test.ts`.
