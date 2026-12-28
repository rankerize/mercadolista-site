# Cuentas, listas compartidas y modo compra

**Ruta:** `/perfil` · **Datos:** Firebase, proyecto `mercadologo` · **Estado:** publicado

## Qué hace

- **Cuenta:** entrar con Google. El comparador funciona igual sin cuenta.
- **Mis listas:** guardar, abrir, compartir y borrar listas de mercado o recetas.
- **Compartir:** por WhatsApp, con un enlace `/?listaId=…`, o invitando un correo.
- **Modo compra:** lista para marcar en el supermercado, con avance en vivo. «Desmarcar todo» pide confirmación.
- **Direcciones y contacto:** datos opcionales para calcular, a futuro, tiendas cercanas.

Cada producto muestra quién lo agregó. Los cambios se ven en todos los dispositivos sin recargar.

## Archivos

| Parte | Archivo |
|---|---|
| Página | `src/pages/perfil.astro` |
| Cuenta, listas y perfil | `src/lib/firebaseAuth.ts` |
| Conexión con Firebase | `src/lib/firebase.ts` |
| Ventana de compartir | `src/components/ShareModal.astro`, `src/scripts/shareModal.ts` |
| Permisos | `firestore.rules` |

## Datos

| Colección | Contenido | Quién accede |
|---|---|---|
| `shared_lists` | Listas y colaboradores | Dueño y colaboradores; solo el dueño borra |
| `user_profiles` | Teléfono, ciudad y direcciones | Solo la propia persona |
| `users/…/lists` | Listas del formato antiguo | Solo la propia persona |

Todo texto escrito por usuarios pasa por `escapeHtml` antes de mostrarse.

## Ten en cuenta

- **Quien tenga el enlace de una lista y una cuenta puede unirse.** Es a propósito, pero el enlace debe tratarse como privado.
- Cambiar `firestore.rules` en el código **no** lo aplica: hay que publicarlo en la consola de Firebase.
- Existe un plan para pasar las cuentas a Supabase, en la rama `feat/supabase-auth`. La web publicada sigue en Firebase.
- No hay pruebas automáticas del inicio de sesión ni de la sincronización.
