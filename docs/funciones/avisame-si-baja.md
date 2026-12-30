# Avísame si baja

**Dónde:** botón en los productos · **API:** `/api/alertas/seguir`, `/api/alertas/seguimientos`, `/api/alertas/mias` · **Estado:** en producción desde el 27 de diciembre de 2026

## Qué hace

La persona sigue un producto y recibe un correo solo si baja lo que pidió. Puede seguir hasta 20.

- **Dónde:** en la tienda del producto o **en cualquier tienda** (solo si la oferta tiene código de barras).
- **Cuándo:** si baja 5, 10, **20 (por defecto)** o 30 %, o cuando llegue a un precio máximo que escribe.

Con sesión de Google puede ver y eliminar sus alertas en `/perfil?tab=alertas`, en tres columnas: producto, precio actual y precio deseado.

## Cómo funciona

1. Al seguirlo, el servidor lee el precio en la tienda. Nunca usa el que manda el navegador.
2. El correo depende de si la persona inició sesión:
   - **Sin sesión:** la primera vez confirma el correo. Después, ese navegador puede seguir más productos sin repetirlo.
   - **Con sesión de Google:** la ventana usa el correo de la cuenta («Te escribiremos a …») y el aviso queda activo de una vez, sin correo de confirmación. El servidor comprueba la sesión con Firebase Admin y exige que el correo esté verificado y sea el mismo que se envía.
   - En los dos casos, la primera vez hay que aceptar el permiso de envío.
3. A las 9 a. m. de Colombia, el VPS llama a `/api/alertas/seguimientos`, que revisa cada producto una vez por ciudad.
4. Si bajó lo suficiente, envía el correo y ese precio pasa a ser el nuevo punto de partida.

Si el precio sube, el punto de partida no cambia. Si está agotado o la tienda no responde, se revisa al día siguiente.

## Archivos

| Parte | Archivo |
|---|---|
| Ventana | `src/components/SeguirModal.astro` |
| Endpoint | `src/pages/api/alertas/seguir.ts` |
| Mis alertas (ver, precio de hoy, eliminar) | `src/pages/api/alertas/mias.ts`, `src/scripts/misAlertas.ts` |
| Precio más bajo entre tiendas | `masBaratoEntreTiendas` en `src/lib/producto.ts` |
| Correo de la sesión de Google | `correoDeSesion` en `src/lib/firebaseAdmin.ts` |
| Reglas y correos | `src/lib/seguimiento.ts` |
| Precio actual en la tienda | `src/lib/productoTienda.ts` |
| Correo confirmado en el navegador | `src/scripts/correoConfirmado.ts` |
| Porcentaje y máximo | `src/lib/alertasLimites.ts` |

Los datos viven en la colección `alertas_seguimientos`, que solo toca el servidor. Las variables son las mismas de las [alertas](alertas-por-correo.md).

## Límites

- 8 solicitudes por minuto por IP al seguir; 60 en «Mis alertas».
- La comparación no usa precios con tarjeta.
- Alkosto y Ktronix no se consultan por dirección: se busca el nombre y se ubica el enlace. Si cambian el nombre, puede no encontrarse.

**Pruebas:** `tests/seguimiento.test.ts`.

## Cambios

- **29 de diciembre de 2026** (Ramón): porcentaje o precio máximo, opción «En cualquier tienda», y pestaña «Mis alertas de precio» en el perfil con precio actual y deseado. No se ha visto un correo de bajada real.
- **29 de diciembre de 2026** (`c8fd037`, Ramón): con sesión de Google ya no se pide ni se confirma el correo. Dos pruebas nuevas; las 500 del proyecto pasan. No se ha probado en el navegador con una cuenta real.
