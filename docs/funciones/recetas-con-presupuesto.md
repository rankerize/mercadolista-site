# Recetas con presupuesto

**Ruta:** `/asistente` · **API:** `GET /api/recetas-presupuesto` · **Estado:** publicado, **con precios del 30 de noviembre de 2026**

## Qué hace

Con el número de personas y el dinero disponible, muestra cuáles de las 12 recetas alcanzan y cuánto cuestan.

## Cómo funciona

1. Ajusta las cantidades al número de personas.
2. Para cada ingrediente toma el empaque más barato que alcance; si ninguno alcanza, compra varios.
3. Muestra primero las recetas que caben en el presupuesto, de mayor a menor costo.
4. Si falta el precio de un ingrediente, la receta va al final y nunca se marca como «cabe».

Cuenta el empaque completo, no solo lo que se usa.

## Actualizar los precios

Los precios están en `src/data/ingredientes-precios.json` y **no se renuevan solos**. Para actualizarlos:

```bash
npx vite-node scripts/build-recipe-prices.ts
```

Son 44 ingredientes con 3 segundos de pausa entre uno y otro. Después hay que hacer commit del archivo y publicar.

## Archivos

| Parte | Archivo |
|---|---|
| Cálculo | `src/lib/recetasPresupuesto.ts` |
| Búsqueda de empaques | `src/lib/precioIngrediente.ts` |
| Recetas | `src/data/recetas.json` |
| Ruta | `src/pages/api/recetas-presupuesto.ts` |

## Límites

De 1 a 20 personas, de $5.000 a $10.000.000, 60 consultas por minuto por IP y precios solo de Bogotá.

No tiene pruebas automáticas propias.
