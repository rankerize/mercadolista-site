# Alertas de ofertas por correo

**Ruta:** `/alertas` · **API:** `/api/alertas`, `/api/alertas/confirmar`, `/api/alertas/baja`, `/api/alertas/enviar` · **Estado:** en producción desde el 27 de diciembre de 2026

## Qué hace

La persona elige hasta 5 categorías y, si quiere, un precio máximo. Recibe un correo diario con hasta 5 productos por categoría, ordenados por lo que cuesta el kilo, el litro o la unidad.

Para avisar sobre un producto concreto está [Avísame si baja](avisame-si-baja.md).

## Cómo funciona

1. La persona se suscribe y acepta el tratamiento de su correo.
2. Recibe un enlace y **confirma con un botón**. Así un antivirus que abre enlaces no confirma por ella.
3. A las 9 a. m. de Colombia, el VPS llama a `/api/alertas/enviar`.
4. El servidor usa los precios guardados de Bogotá y envía los correos por lotes con Resend.
5. Cada correo trae enlace de baja. Darse de baja **borra** el documento con el correo.

## Archivos

| Parte | Archivo |
|---|---|
| Página | `src/pages/alertas.astro` |
| Validación, tokens y correo | `src/lib/alertas.ts` |
| Qué ofertas entran | `src/lib/alertasOfertas.ts` |
| Límites | `src/lib/alertasLimites.ts` |
| Envío con Resend | `src/lib/email.ts` |
| Firestore desde el servidor | `src/lib/firebaseAdmin.ts` |

Los correos viven en la colección `alertas_suscriptores`, que solo toca el servidor.

## Variables

`RESEND_API_KEY`, `RESEND_FROM` (opcional), `CRON_SECRET`, `PUBLIC_SITE_URL` (opcional) y `FIREBASE_SERVICE_ACCOUNT_JSON`.

## Ten en cuenta

- La llamada diaria debe llevar `Content-Type: application/json`; sin él, Astro responde 403 ([ERR-010](../BITACORA_DE_ERRORES.md)).
- No se envía dos veces a la misma persona en menos de 20 horas.
- El plan gratis de Resend permite 100 correos al día y 3.000 al mes, **compartidos con otros sitios**.
- El remitente es de otro dominio, porque `mercadolista.com` aún no está verificado en Resend.
- **Pendiente:** rotar la clave de Resend ([ERR-015](../BITACORA_DE_ERRORES.md)).

**Registro en el VPS:** `journalctl -u alertas`.

**Pruebas:** `tests/alertas.test.ts` y `tests/alertasApi.test.ts`.
