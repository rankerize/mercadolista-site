# Plan de copias de seguridad de Supabase (para revisión)

**Estado (2026-11-30):** script instalado en el VPS y **una copia manual** hecha. No está
programada, no se sube fuera del VPS y **no se ha ensayado la restauración**.

- Script: `scripts/backup/supabase-backup.sh`, instalado en `/opt/backups/supabase/`.
  Todavía no rota copias, no sube nada ni avisa. Un cambio aquí hay que instalarlo a mano.
- Copia: `/opt/backups/supabase/copias/supabase-20261201T003239Z.tar` (700 KiB; la marca de
  tiempo es UTC). Tardó cerca de 1 segundo.
- Verificado: huellas SHA-256 correctas, las cinco partes cifradas con `age` tienen cabecera de
  `age` y los contenedores de Supabase conservaron sus ID y siguen `healthy`.
- No verificado: que las partes se puedan descifrar y restaurar. Como control, `pg_restore --list`
  leyó volcados generados aparte, no el contenido de la copia.

## Situación al redactar el plan

- Hostinger lista **2 copias del VPS completo**: 2026-11-24 y 2026-11-15 (UTC). No se ha probado
  restaurarlas. Según la propia operación de restauración, sobrescribe **todo el VPS**, es decir,
  también las demás aplicaciones que corren en él.
- En el VPS no se vio ninguna tarea de copia de Supabase: el crontab de `root` no mostró tareas, y
  ni los nombres en `/etc/cron.d` ni los temporizadores apuntan a una.
- Instalados: `age` y `gpg`. No están `restic`, `rclone`, `borg` ni `aws`.
- Tamaños: base `postgres` 12 MB, `_supabase` 7,8 MB, carpeta de datos 68 MB, archivos 8 KB.
  Hay 51 GB libres.

Las copias de Hostinger sirven como último recurso ante la pérdida del VPS. No sirven para
recuperar solo Supabase sin devolver en el tiempo todo lo demás.

## Objetivo

| | Propuesta |
|---|---|
| Pérdida máxima de datos | 24 horas |
| Tiempo de recuperación | Por medir en el primer ensayo |
| Frecuencia | Diaria, de madrugada (hora de Colombia) |
| Retención | 14 diarias, 8 semanales, 6 mensuales |
| Copia local en el VPS | Últimos 3 días, cifrada |
| Copia externa | Obligatoria, en otro proveedor |

Si perder un día de cambios es demasiado cuando haya usuarios, se puede pasar a cada 6 horas.

## Qué incluye cada copia

1. Roles de Postgres (`pg_dumpall --globals-only`).
2. Bases `postgres` y `_supabase` (`pg_dump -Fc`, una por una).
3. Volumen `supabase_db-config`, que contiene `pgsodium_root.key` (necesaria para Vault).
4. `volumes/storage`, `volumes/functions` y `volumes/snippets`.
5. Configuración: `.env`, `docker-compose.yml`, el resto de `volumes/` salvo `db/data`, y
   `/docker/traefik/dynamic/supabase.yml`.

No se copia en caliente `volumes/db/data`: copiar los archivos de un Postgres en marcha puede dar
una copia inservible. La base y los archivos de Storage no se capturan en el mismo instante.

## Seguridad

- Se cifra con `age` mientras se genera; no se escribe ningún archivo sin cifrar en disco.
- Clave pública de cifrado (creada el 2026-11-30):
  `age1jafhqes2ndq886hvrnnfcn077uxy42l08ga8hf6xdjuzj48dqahss7e4wq`
  La clave privada correspondiente se generó en un archivo en el Mac, fuera del repositorio.
- El VPS solo tendrá la **clave pública**. La **clave privada** se guarda fuera del VPS, en un
  gestor de contraseñas, con una segunda copia en poder de otra persona de confianza o en un lugar
  separado. **Si se pierde, las copias no se pueden abrir.**
- La credencial de subida no debe permitir borrar, y el destino debe bloquear el borrado durante
  la retención. Así, quien tome el control del VPS no puede eliminar las copias externas.
- Las copias contienen datos personales y todas las claves de Supabase. Con 6 meses de retención,
  los datos de alguien que pida su eliminación seguirán en copias antiguas durante ese plazo.
  Revisar `/privacidad` y los requisitos de protección de datos antes de cargar datos reales.

## Destino externo: Backblaze B2 (elegido el 2026-11-30)

Para subir se instalaría `rclone`.

Tres buckets privados con Object Lock en modo **governance**, para que cada copia quede protegida
durante todo su plazo:

| Bucket (sufijo) | Retención por defecto | Regla de ciclo de vida |
|---|---|---|
| `diarias` | 14 días | ocultar a los 14 días, borrar 1 día después |
| `semanales` | 56 días | ocultar a los 56 días, borrar 1 día después |
| `mensuales` | 180 días | ocultar a los 180 días, borrar 1 día después |

- Cada copia usa un nombre de archivo único.
- La retención por defecto solo se aplica a archivos subidos después de configurarla.
- Según la documentación, Object Lock no se puede desactivar una vez activado.
- En modo governance puede borrar antes de tiempo quien tenga la capacidad `bypassGovernance`.
  Se elige sobre compliance para poder atender una eliminación obligatoria de datos.

**Clave del VPS:** limitada a esos tres buckets. Capacidades previstas: `listBuckets`,
`listAllBucketNames`, `listFiles`, `readFiles`, `writeFiles`. **Sin** `deleteFiles`,
`bypassGovernance`, `writeBucketRetentions`, `writeFileRetentions` ni `writeKeys`.

Las páginas consultadas no dicen qué capacidades dan los tipos de acceso de la web
(Read and Write, Read Only, Write Only). Por eso la clave se creará con lista explícita
(API `b2_create_key` o la CLI; la sintaxis está por confirmar). Falta comprobar que `rclone`
funcione con ese conjunto y que el VPS no pueda borrar una copia bloqueada.

Documentación:
[claves](https://www.backblaze.com/docs/cloud-storage-create-and-manage-app-keys),
[capacidades](https://www.backblaze.com/docs/cloud-storage-application-key-capabilities),
[Object Lock](https://www.backblaze.com/docs/cloud-storage-object-lock).

## Automatización y avisos

- Un script en `/opt/backups/supabase/`, ejecutado por un temporizador de systemd.
- Falla completa si falla cualquier parte; una copia a medias no se sube como válida.
- Prioridad baja de CPU y disco para no afectar a las otras aplicaciones.
- Se genera una suma SHA-256 y se comprueba lo subido.
- Aviso a un monitor externo al terminar bien. Si pasan 26 horas sin esa señal, avisa. Un aviso
  enviado desde el propio VPS no serviría si el VPS está caído.

## Ensayo de restauración

Una copia no cuenta hasta haberla restaurado.

1. Descargar una copia del destino externo y descifrarla **donde está la clave privada**.
2. Restaurar en un Postgres temporal con la misma imagen (`supabase/postgres:17.6.1.136`),
   sin red ni puertos publicados y con 1 GB de límite de memoria. Si es en el VPS, se envían los
   datos descifrados por SSH y la clave privada nunca llega al servidor.
3. Comparar tablas, filas, políticas RLS, funciones y publicación de tiempo real.
4. Eliminar solo el contenedor y el volumen temporales del ensayo.
5. Anotar la fecha, el tiempo que tomó y lo que falló.

Restaurar sobre la imagen de Supabase puede dar conflictos con roles y objetos que ya trae. El
procedimiento exacto se fijará en el primer ensayo. Este ensayo cubre la base; la recuperación de
toda la instalación (configuración, claves y archivos) debe ensayarse aparte.

Repetir cada mes y después de cambios importantes en las tablas.

## Fases

1. Elegir destino, guardar las claves y decidir quién recibe los avisos.
2. Crear el script y hacer una copia manual, todavía sin programarla.
3. Ensayar la restauración.
4. Configurar la subida externa con protección contra borrado.
5. Programar, activar el aviso y provocar un fallo para comprobar que avisa.

**Condición para cargar datos reales:** fases 1 a 5 completadas.

## Decisiones pendientes

- [x] Destino externo: Backblaze B2.
- [ ] ¿Bastan 24 horas de pérdida máxima?
- [ ] ¿Quién guarda la clave privada y su respaldo?
- [ ] ¿Por dónde llegan los avisos?
- [ ] ¿Se aprueba la retención de 6 meses?
