# Rutas de la API

Todas están en `src/pages/api/`. El límite es por IP y por minuto; al pasarlo responden 429 con `Retry-After`.

| Ruta | Método | Para qué | Límite |
|---|---|---|---|
| `/api/buscar` | GET | [Buscar un producto](../funciones/buscador.md) | 30 |
| `/api/sugerencias` | GET | Autocompletado del encabezado | 120 |
| `/api/unidad` | GET | [Precio por unidad](../funciones/compra-por-unidad.md) | 30 |
| `/api/lista` | POST | [Cotizar una lista](../funciones/lista-de-compras.md) | 10 |
| `/api/internacional` | GET | [Amazon, eBay y AliExpress](../funciones/compras-internacionales.md) | 20 |
| `/api/categoria` | GET | [Página de una categoría](../funciones/categorias.md) desde el catálogo propio | 120 |
| `/api/asistente` | POST | [Receta e ingredientes](../funciones/asistente.md) | 15 |
| `/api/recetas-presupuesto` | GET | [Recetas que alcanzan](../funciones/recetas-con-presupuesto.md) | 60 |
| `/api/identificar-imagen` | POST | [Producto por foto](../funciones/camara-y-codigo-de-barras.md) | 25 |
| `/api/buscar-barcode` | GET | Producto por código de barras | 40 |
| `/api/alertas` | POST | [Suscribirse a ofertas](../funciones/alertas-por-correo.md) | 5 |
| `/api/alertas/seguir` | POST | [Seguir un producto](../funciones/avisame-si-baja.md) | 8 |
| `/api/alertas/mias` | POST | [Ver y eliminar mis alertas](../funciones/avisame-si-baja.md) | 60; exige sesión de Google |
| `/api/alertas/confirmar`, `/api/alertas/baja` | POST | Confirmar o darse de baja | Sin límite; exigen un token |
| `/api/alertas/enviar`, `/api/alertas/seguimientos` | POST | Tareas diarias del VPS | Exigen `CRON_SECRET` |
| `/api/ciudades`, `/api/tiendas` | GET | Listas fijas | Sin límite |

## Errores comunes

| Código | Significado |
|---|---|
| 422 | Falta un dato o no es válido |
| 429 | Demasiadas solicitudes |
| 503 | Servicio sin configurar o apagado: falta una variable, o el catálogo no está encendido |

El límite vive en la memoria del servidor (`src/lib/rateLimit.ts`): se reinicia con cada publicación.
