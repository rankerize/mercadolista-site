# Migración de listas y usuarios: Firebase → Supabase

Guía general del montaje: [SUPABASE.md](SUPABASE.md).

**Estado (2026-11-30):** las pruebas pasaron con `rollback` y después la migración **se aplicó**
en el Supabase del VPS. Las tablas están vacías. Producción sigue usando Firebase y no se ha
cambiado código de la aplicación.

Verificado tras aplicarla: seis tablas en `public` con RLS, ningún permiso de lectura ni escritura
para `anon` en ellas, tres de ellas publicadas para tiempo real y la API pública respondiendo
`401` a la clave `anon`. Ese error sugiere hacer un `GRANT` a `anon`: **no hacerlo**, el rechazo es
intencional.

Se aplicó con `psql`, no con la CLI de Supabase, así que **no quedó registrada en un historial de
migraciones**. No volver a ejecutar este archivo sobre la misma base; los cambios van en
migraciones nuevas. Las pruebas, tal como están, requieren una base sin la migración.

No probado: la API con una sesión iniciada, la entrega de eventos en tiempo real, el inicio de
sesión real, la concurrencia y la importación de datos de Firebase.

## Archivos

- `supabase/migrations/20261130000000_listas_y_usuarios.sql`: tablas, permisos (RLS) y tiempo real.
- `supabase/tests/listas_y_usuarios_test.sql`: pruebas con usuarios ficticios, pensadas para
  ejecutarse dentro de una transacción que termina en `rollback`.

## Equivalencias

| Firestore | Supabase |
|---|---|
| Firebase Authentication | `auth.users` + `private.firebase_user_map` |
| `user_profiles/{uid}` | `public.profiles` |
| `shared_lists/{id}` | `public.lists` (el ID antiguo queda en `firebase_id`) |
| arreglo `items` | `public.list_items`, una fila por producto |
| `collaboratorIds`, `collaborators` | `public.list_members` |
| `sharedWithEmails` | `public.list_invites` |
| `users/{uid}/lists` (formato antiguo) | `public.lists` |

## Cambios de comportamiento

- Para unirse con un enlace se llama a `join_list(token)` **antes** de leer la lista.
- En listas migradas el token es el ID de Firebase, así que los enlaces enviados siguen sirviendo.
- El dueño puede quitar miembros y cambiar el enlace (`rotate_share_link`). Sin cambiarlo,
  quien tenga el enlace puede volver a entrar.
- Un colaborador sale con `leave_list(id)`.
- El acceso por invitación exige correo confirmado.
- El autor de un producto lo asigna la base y no se cambia al editarlo.
- `toggleItemBought` pasa a actualizar una fila por `id`, no por posición en el arreglo.
- En tiempo real, los eventos de borrado de Postgres Changes no se filtran con RLS ni admiten
  los mismos filtros que las altas y ediciones. Verificarlo al adaptar la app.

## Modo Supabase local (2026-11-30)

El código está en la rama `feat/supabase-auth`, en el worktree
`../Comparador de precios-supabase`, creado desde `main`. En commits locales, **sin `push`**.
Los documentos, las tablas y los scripts de la migración están en la misma rama.

- Se activa con `scripts/dev/configurar-supabase-local.sh` (escribe `.env.local`, fuera de Git).
  Para volver a Firebase, borrar `.env.local` y reiniciar `npm run dev`.
- Solo funciona en desarrollo: en la compilación el modo queda apagado.
- Solo está conectado el inicio de sesión. Listas y perfiles no tocan Firestore y todavía no
  usan Supabase.
- Verificado: 33 pruebas pasan y el usuario confirmó que, al entrar con Google en la app local,
  aparece su nombre. En Supabase sigue habiendo 1 usuario.

## Pendiente antes de usuarios reales

Configuración vista en el `.env` del VPS (2026-11-30):

- [ ] **Correo:** `SMTP_HOST=supabase-mail` y no hay un contenedor con ese nombre en el VPS.
      Sin un SMTP real no se esperan correos de confirmación ni de recuperación.
- [x] **Google** activado el 2026-11-30 con `scripts/auth/configurar-google.sh` (cliente
      `Mercado Lista - Supabase` del proyecto `mercadologo`). Comprobado que Supabase redirige a
      Google y que Google muestra su pantalla de acceso. El inicio de sesión real funcionó: quedó
      1 usuario con Google y correo confirmado. La aplicación todavía usa Firebase.
- [ ] **Cambiar el secreto de Google antes de tener usuarios reales:** quedó expuesto en una
      conversación con un asistente. Crear uno nuevo, volver a ejecutar el script con `--json`,
      probar el acceso, desactivar y borrar el anterior, y borrar los JSON de Descargas.
- [ ] **Quitar `http://localhost:3001/**`** de `ADDITIONAL_REDIRECT_URLS` antes de producción.
- [ ] **URL del sitio:** `SITE_URL` apunta a `https://srv1760223.hstgr.cloud`; debe apuntar a la web
      y deben añadirse las URL de redirección permitidas.
- [ ] **Studio:** es público en internet; revisar su clave y quién la tiene.
- [ ] **Registro:** `DISABLE_SIGNUP=false` con la API pública. Decidir límites antes de abrirlo.
- [x] `ENABLE_EMAIL_AUTOCONFIRM=false`. Debe seguir así: las invitaciones por correo dependen de ello.
- [ ] **Copias de seguridad** automáticas, fuera del VPS, con una restauración probada.
- [ ] **Acceso de desarrolladores:** el usuario compartido de Studio ve todos los datos personales.
      Definir quién lo tiene cuando haya datos reales y usar datos ficticios para desarrollar.

## Fases

1. ~~Probar la migración con `rollback`~~ (hecho el 2026-11-30).
2. ~~Aplicarla~~ (hecho el 2026-11-30). Falta probar la API con cuentas ficticias.
3. Configurar Google (hecho el 2026-11-30) y correo.
4. Adaptar la app en una rama, detrás de un interruptor; Firebase sigue siendo el valor por defecto.
5. Exportar de Firebase (cuentas y Firestore) y ensayar la importación.
   - Los exportados contienen datos personales y hashes de contraseñas: **nunca van a Git**.
   - **Por verificar:** si esta versión de Auth importa los hashes de contraseña de Firebase.
     Si no, esas personas tendrán que restablecerla, lo que requiere correo funcionando.
   - **Por verificar:** que quien entre con Google quede unido a su cuenta importada.
6. Corte: ventana definida, copia final, comparación de conteos y plan para volver a Firebase,
   incluido qué pasa con los cambios hechos después del corte.

## Cómo se ejecutaron las pruebas (fase 1)

Solo sirve en una base sin la migración. En el VPS actual fallará porque los objetos ya existen.
Desde la raíz del repositorio. Termina en `rollback`; si algo falla, `ON_ERROR_STOP` corta la
sesión y la transacción tampoco se guarda.

```bash
( echo 'begin;'; cat supabase/migrations/20261130000000_listas_y_usuarios.sql supabase/tests/listas_y_usuarios_test.sql; echo 'rollback;' ) | ssh -o IdentityAgent=none vps-fala "docker exec -i supabase-db psql -U postgres -d postgres -X -v ON_ERROR_STOP=1"
```
