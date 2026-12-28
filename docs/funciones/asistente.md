# Asistente de compras y recetas

**Ruta:** `/asistente`, enlace en el menú lateral y botón flotante en el home y el perfil · **API:** `POST /api/asistente` · **Estado:** publicado, **sin inteligencia artificial en producción**

## Qué hace

La persona escribe, por ejemplo, «ajiaco para 4 personas». Recibe ingredientes con cantidades, cotizados en las tiendas, y puede guardarlos como receta o enviarlos por WhatsApp.

## Cómo funciona

1. Lee el número de personas del texto; si no aparece, usa el del formulario.
2. Si existe `GEMINI_API_KEY`, pide la receta a Gemini, con 9 segundos de espera.
3. Si no hay clave o falla, usa las 12 recetas de `src/data/recetas.json`.
4. La página cotiza los ingredientes con [`/api/lista`](lista-de-compras.md).

## Problema abierto

**En Hostinger falta `GEMINI_API_KEY`** ([ERR-013](../BITACORA_DE_ERRORES.md)). Las 12 recetas del archivo funcionan. Para cualquier otra, el sistema toma palabras sueltas del texto como si fueran ingredientes, y el resultado no sirve.

Al poner la clave, comprobar también el modelo: el código pide `gemini-1.5-flash`, que puede ya no estar disponible.

## Archivos

| Parte | Archivo |
|---|---|
| Página | `src/pages/asistente.astro` |
| Botón flotante | `src/components/AssistantChatWidget.astro` |
| Ruta | `src/pages/api/asistente.ts` |

## Límites

15 consultas por minuto por IP y 500 letras por consulta. El campo `origen` de la respuesta dice si vino de `gemini` o de `catalogo_inteligente`.

**Pruebas:** `tests/comparador.test.ts`.

Relacionado: [recetas con presupuesto](recetas-con-presupuesto.md).
