# Avísame si baja

**Dónde:** botón en los productos · **API:** `/api/alertas/seguir`, `/api/alertas/seguimientos` · **Estado:** en producción desde el 27 de diciembre de 2026

## Qué hace

La persona sigue un producto de una tienda y recibe un correo solo si baja **20 % o más**. Puede seguir hasta 20.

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
| Correo de la sesión de Google | `correoDeSesion` en `src/lib/firebaseAdmin.ts` |
| Reglas y correos | `src/lib/seguimiento.ts` |
| Precio actual en la tienda | `src/lib/productoTienda.ts` |
| Correo confirmado en el navegador | `src/scripts/correoConfirmado.ts` |
| Porcentaje y máximo | `src/lib/alertasLimites.ts` |

Los datos viven en la colección `alertas_seguimientos`, que solo toca el servidor. Las variables son las mismas de las [alertas](alertas-por-correo.md).

## Límites

- 8 solicitudes por minuto por IP.
- Alkosto y Ktronix no se consultan por dirección: se busca el nombre y se ubica el enlace. Si cambian el nombre, puede no encontrarse.

**Pruebas:** `tests/seguimiento.test.ts`.

## Cambios

- **29 de diciembre de 2026** (`c8fd037`, Ramón): con sesión de Google ya no se pide ni se confirma el correo. Dos pruebas nuevas; las 500 del proyecto pasan. No se ha probado en el navegador con una cuenta real.
