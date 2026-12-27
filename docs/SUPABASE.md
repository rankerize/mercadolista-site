# Supabase en Mercado Lista: guía para el equipo

Empieza aquí. Estado a **2026-11-30** (en el VPS algunas marcas son UTC y dicen 2026-12-01).

> **La web publicada sigue usando Firebase.** Supabase solo se usa para probar el inicio de
> sesión en desarrollo local. No hay datos reales en Supabase y **no se deben cargar todavía**.

## 1. Estado

| Parte | Estado |
|---|---|
| Entrar con Google en Supabase | ✅ Probado en la app local |
| Tablas y permisos de listas y usuarios | ✅ Aplicados, vacíos (hay 1 usuario de prueba) |
| Listas y perfiles en la app con Supabase | ❌ Sin hacer |
| Seguir un producto y «Mis productos» | ✅ Probado guardando desde la app local. No está en producción |
| Revisión diaria de precios en el VPS | ✅ Programada; la primera pasada manual encontró 5 de 5 |
| Avisos de cambios de precio | ❌ Sin hacer |
| Registro y recuperación con contraseña | ❌ Sin hacer (falta correo SMTP) |
| Migración de datos desde Firebase | ❌ Sin hacer |
| Copia de seguridad | ⚠️ Una copia manual en el VPS; restauración sin probar |
| Copias externas, automáticas y con avisos | ❌ Sin hacer |

## 2. Cómo está montado

```text
Navegador ──HTTPS──> https://srv1760223.hstgr.cloud
                          │  Traefik (archivo /docker/traefik/dynamic/supabase.yml)
                          ▼
                     127.0.0.1:8000  Envoy (pasarela de Supabase)
                          ├── Studio      (panel; pide usuario y clave)
                          ├── Auth        (Google)
                          ├── REST        (API; permisos por RLS)
                          └── Storage, Realtime, Edge Functions
                                   └── Postgres
```

- **Servidor:** VPS de Hostinger KVM 2 (2 CPU, 8 GB, Ubuntu 24.04, Docker y Traefik).
- **Supabase:** `/opt/supabase`, 11 contenedores, referencia `self-hosted/v0.8.3`, Postgres
  `supabase/postgres:17.6.1.136`. **La instalación ya existía** antes de este trabajo (sus
  archivos son del 2026-10-24); aquí no está documentado cómo se instaló.
- **Compartido:** en el mismo VPS corren `la66`, `atenea-worker`, `arm-demo` y `traefik`.
- **Un solo proyecto:** el Studio autoalojado no permite crear más proyectos.
- **Postgres** no está publicado a internet: los puertos 5432 y 6543 solo escuchan en el VPS.
- `pgvector` 0.8.2 está disponible y **no activado**.

## 3. Cómo se hizo, paso a paso

1. **Revisión.** El conector MCP `supabase-rankerize` apuntaba a un proyecto de Supabase Cloud,
   no al VPS. Se trabajó por SSH. La base no tenía tablas de aplicación.
2. **Nombre en Studio.** `STUDIO_DEFAULT_PROJECT=Supabase VPS mercadolista.com` y se recreó solo
   Studio. Es un nombre visible; no conecta ningún dominio.
3. **Tablas y permisos.** Se escribió
   [`supabase/migrations/20261130000000_listas_y_usuarios.sql`](../supabase/migrations/20261130000000_listas_y_usuarios.sql),
   se probó dentro de una transacción con `rollback`
   ([pruebas](../supabase/tests/listas_y_usuarios_test.sql)) y después se aplicó con `psql`.
4. **Google.** Cliente OAuth `Mercado Lista - Supabase` (aplicación web) en el proyecto de Google
   **`mercadologo`** (no `mercadologo-falabella`). Única URI de redireccionamiento:
   `https://srv1760223.hstgr.cloud/auth/v1/callback`; sin orígenes de JavaScript. Se activó con
   [`scripts/auth/configurar-google.sh`](../scripts/auth/configurar-google.sh), instalado en
   `/opt/supabase-admin/`. El script activa las cuatro variables `GOTRUE_EXTERNAL_GOOGLE_*`,
   permite `http://localhost:3001/**` como retorno, recrea solo Auth y deja copias
   `.bak-google-*` en `/opt/supabase`.
5. **App local.** [`src/lib/supabaseAuth.ts`](../src/lib/supabaseAuth.ts) (PKCE) y un desvío en
   [`src/lib/firebaseAuth.ts`](../src/lib/firebaseAuth.ts). Dependencia:
   `@supabase/supabase-js` 2.119.0.
6. **Copia de seguridad.** [`scripts/backup/supabase-backup.sh`](../scripts/backup/supabase-backup.sh),
   instalado en `/opt/backups/supabase/`. Ver [plan de copias](PLAN_COPIAS_SUPABASE.md).

## 4. Base de datos

| Tabla | Contenido | Tiempo real |
|---|---|---|
| `public.profiles` | Teléfono y direcciones (dato personal) | No |
| `public.lists` | Listas y recetas | Sí |
| `public.list_items` | Un producto por fila | Sí |
| `public.list_members` | Colaboradores | Sí |
| `public.list_invites` | Invitaciones por correo | No |
| `public.list_share_links` | Token de `/?listaId=…` | No |
| `private.firebase_user_map` | Relación de cuentas para la migración | No |


### Seguimiento de productos

Migración [`20261201000000_productos_seguidos.sql`](../supabase/migrations/20261201000000_productos_seguidos.sql),
con [pruebas](../supabase/tests/productos_seguidos_test.sql). Aplicada con `psql`; tampoco debe
volver a ejecutarse.

| Tabla | Contenido |
|---|---|
| `public.tracked_products` | Oferta que sigue cada persona: tienda, nombre, URL, ciudad y precio inicial (máximo 100) |
| `public.price_history` | Precios con fecha. La persona solo lee; hoy solo se guarda el precio inicial |

- Código: `src/lib/tracking.ts`, `src/scripts/followButton.ts` y la página `/seguidos`
  (responde 404 fuera del modo local).
- No hay botón en compras internacionales.
- El precio inicial lo envía el navegador: sirve a quien lo sigue, no como dato verificado.
- Pendiente: avisos de cambios. La revisión automática se describe abajo.

### Revisión automática de precios

```text
systemd (10:00 UTC = 5:00 a. m. Colombia, hasta 10 min después)
  └─ /opt/revisor-precios/revisar-precios.sh
       ├─ lee en Postgres qué revisar (docker exec)
       ├─ contenedor node:22-alpine: consulta las tiendas. Sin claves de la base
       └─ escribe los precios en public.price_history
```

- Código: `src/lib/priceCheck.ts` (reutiliza los conectores de la app) y `scripts/precios/`.
- Agrupa por tienda, URL y ciudad; pausa de 3 s; máximo 200 ofertas por pasada; deja una
  tienda tras 3 errores seguidos; no repite lo revisado hace menos de 6 horas.
- Solo anota si es la misma URL, o el mismo código de barras y hay uno solo. No usa parecidos.
- La URL guardada solo se acepta si es del sitio de la tienda; las consultas van a las
  direcciones configuradas en el código.
- El contenedor `revisor-precios-imagen` está creado y **nunca se inicia**: evita que la
  limpieza diaria (`docker image prune -a`) borre Node. **No borrarlo.**

| Para | Comando en el VPS |
|---|---|
| Ver las últimas pasadas | `journalctl -u revisor-precios.service -n 50 --no-pager` |
| Próxima pasada | `systemctl list-timers revisor-precios.timer` |
| Ensayo sin guardar | `/opt/revisor-precios/revisar-precios.sh --ensayo --todos` |
| Pausar | `systemctl disable --now revisor-precios.timer` |
| Reanudar | `systemctl enable --now revisor-precios.timer` |

**Actualizarlo:** un cambio en los conectores no llega solo al VPS. Ejecutar
`npm run build:precios` e instalar `scripts/precios/build/revisar-precios.mjs` en
`/opt/revisor-precios/` (permisos 644).

**Límites:** si falla, solo queda en el registro: **nadie recibe un aviso**. El servicio termina
con error cuando había ofertas y no encontró ninguna; un fallo parcial no lo marca. Las tiendas
pueden cambiar sus API o bloquear el servidor. El historial crece una fila por producto y pasada.

Productos más seguidos, sin datos personales (en el SQL Editor):

```sql
select url, min(product_name) as producto, min(store_name) as tienda,
       count(distinct user_id) as personas
from public.tracked_products
group by url
order by personas desc
limit 20;
```

- Funciones: `join_list(token)`, `leave_list(id)`, `rotate_share_link(id)`.
- Las seis tablas de `public` tienen RLS. El rol `anon` no tiene permisos sobre ellas.
- Detalle y cambios de comportamiento: [plan de migración](MIGRACION_SUPABASE.md).

**Cambios nuevos:** en un archivo nuevo dentro de `supabase/migrations/`. La primera migración se
aplicó con `psql`, **no quedó en el historial de la CLI** y no debe volver a ejecutarse. No hay
un entorno de pruebas aparte: acuerden cada cambio antes de aplicarlo en el VPS.

## 5. Correr la app con Supabase en tu equipo

Necesitas Node y esta rama. Desde la raíz del repositorio:

```bash
npm ci
```

Crea `.env.local` (ya está en `.gitignore`):

```env
PUBLIC_AUTH_PROVIDER=supabase
PUBLIC_SUPABASE_URL=https://srv1760223.hstgr.cloud
PUBLIC_SUPABASE_ANON_KEY=<clave anon, pídela al responsable del proyecto>
```

Quien tenga el alias SSH `vps-fala` puede crearlo con `scripts/dev/configurar-supabase-local.sh`.
**Quien no tenga SSH no lo necesita:** basta con crear el archivo a mano.
**Nunca pongas la `service_role`** en una variable `PUBLIC_`.

```bash
npm run dev
```

Abre `http://localhost:3001`. El retorno de Google solo está permitido para ese puerto.

- Para volver a Firebase: borra `.env.local` y reinicia.
- En modo Supabase las listas y perfiles **no funcionan todavía** y no tocan Firestore.
- El modo solo existe en desarrollo (`import.meta.env.DEV`). En una compilación queda apagado,
  aunque las variables `PUBLIC_*` presentes al compilar sí quedan copiadas en el servidor.
- `npm run build` modifica `dist/` y los sitemaps, que están en Git. No los incluyas por error.

## 6. Accesos: qué se comparte y qué no

| Acceso | ¿Se entrega a desarrolladores? |
|---|---|
| Este repositorio | Sí |
| Clave `anon` | Sí, para desarrollar |
| Studio (usuario y clave, compartidos) | Solo a quien deba administrar la base |
| `service_role` | Solo si es indispensable para código de servidor |
| SSH o `root` del VPS | **No** para trabajar en Supabase: da acceso a todas las aplicaciones |
| Llave privada de las copias | Solo quienes respondan por la recuperación |
| Secreto del cliente de Google | Solo quien administra la configuración |

Las claves se pasan por un gestor de contraseñas. **Nunca por Git, chats, correo ni capturas.**

Studio da control amplio sobre la base y no distingue quién hizo cada cambio. Cuando haya datos
reales, quien tenga ese acceso verá teléfonos y direcciones.

## 7. Reglas

1. **No** ejecutar el `GRANT … TO anon` que sugiere el error `permission denied` de la API: el
   rechazo es intencional.
2. **No** desbloquear `/mcp` en Envoy. Traefik y un túnel SSH entran por el mismo puerto, así que
   permitir la IP interna de Docker probablemente lo abriría a internet (inferencia a partir de
   la configuración, no probada).
3. **No** borrar el proyecto de Google/Firebase `mercadologo`: contiene el cliente OAuth nuevo y
   lo que usa la web actual.
4. **No** cargar datos reales hasta completar la lista de la sección 8.
5. **No** reiniciar ni actualizar el VPS sin coordinar: afecta a todas las aplicaciones.

## 8. Pendiente antes de usuarios reales

En orden sugerido:

- [ ] **Cambiar el secreto de Google** (quedó expuesto en un chat con un asistente): crear uno
      nuevo, ejecutar el script con `--json`, probar la entrada, desactivar y borrar el anterior
      y borrar los JSON descargados.
- [ ] Ensayar la restauración de la copia.
- [ ] Copias externas en Backblaze B2, programadas, con protección contra borrado y avisos.
      Los tres buckets se reportaron como creados; su configuración no se ha comprobado.
- [ ] Revisar la clave de Studio y quién la tiene. La página es pública.
- [ ] Decidir sobre el registro abierto (`DISABLE_SIGNUP=false`).
- [ ] Conectar listas y perfiles en la app, y probar la API con sesión y el tiempo real.
- [ ] Definir `SITE_URL` y los retornos de producción; quitar `http://localhost:3001/**`.
- [ ] Configurar SMTP si habrá cuentas con contraseña (`SMTP_HOST=supabase-mail` no tiene
      contenedor en el VPS).
- [ ] Revisar los mensajes `out of memory` del kernel (3 líneas en 30 días, sin analizar) y
      medir con carga. Medición puntual: unos 3,5 GB de RAM disponibles.
- [ ] Importar desde Firebase y verificar cuentas, listas y vuelta atrás.
- [ ] Actualizar `/privacidad` (copias de hasta 6 meses, ubicación de los datos).
- [ ] Verificar si quedó un cliente OAuth sobrante en `mercadologo-falabella`.

## 9. Problemas conocidos

| Síntoma | Qué hacer |
|---|---|
| `ssh vps-fala` se queda colgado al autenticar | `ssh -o IdentityAgent=none vps-fala` |
| Google Cloud pide «acceso adicional» a `mercadologo` | Estás en otra cuenta de Google; cámbiala |
| La API responde `401 permission denied` sin sesión | Es lo esperado |
| Al probar el retorno: `ERR_CONNECTION_REFUSED` en `localhost:3001` | La app local está apagada. La URL puede contener tokens: no la compartas |
| `https://srv1760223.hstgr.cloud/mcp` responde `403` | Está bloqueado a propósito |

Incidentes con su causa: [bitácora de errores](BITACORA_DE_ERRORES.md).
