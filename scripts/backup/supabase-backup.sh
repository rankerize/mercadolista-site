#!/usr/bin/env bash
# Copia cifrada de Supabase autoalojado. Se instala en /opt/backups/supabase/ del VPS.
# Ver docs/PLAN_COPIAS_SUPABASE.md.
#
# Cada parte se cifra con age mientras se genera: no se escribe nada sin cifrar en disco.
# Aquí solo va la clave PÚBLICA. La privada nunca debe llegar al servidor.
set -euo pipefail
umask 077

RECIPIENT="age1jafhqes2ndq886hvrnnfcn077uxy42l08ga8hf6xdjuzj48dqahss7e4wq"
SUPABASE_DIR="/opt/supabase"
BASE_DIR="/opt/backups/supabase"
OUT_DIR="$BASE_DIR/copias"
DB_CONTAINER="supabase-db"

exec 9>"$BASE_DIR/.lock"
flock -n 9 || { echo "Ya hay una copia en curso" >&2; exit 1; }

stamp="$(date -u +%Y%m%dT%H%M%SZ)"
name="supabase-$stamp"
mkdir -p "$OUT_DIR"
final="$OUT_DIR/$name.tar"
[ ! -e "$final" ] || { echo "Ya existe $final" >&2; exit 1; }

# Si algo falla, no queda una copia a medias con aspecto de válida.
work="$(mktemp -d "$OUT_DIR/.en-curso.XXXXXX")"
trap 'rm -rf -- "$work"' EXIT
parts="$work/$name"
mkdir "$parts"

encrypt() { age --encrypt --recipient "$RECIPIENT" --output "$parts/$1.age"; }

# supabase_admin es el superusuario: hace falta para exportar los roles.
docker exec "$DB_CONTAINER" pg_dumpall -U supabase_admin --globals-only | encrypt roles.sql
for db in postgres _supabase; do
  docker exec "$DB_CONTAINER" pg_dump -U supabase_admin -Fc -d "$db" | encrypt "db-$db.dump"
done

# Volumen con pgsodium_root.key (necesaria para Vault).
db_config="$(docker volume inspect supabase_db-config --format '{{.Mountpoint}}')"
tar -C "$db_config" -cf - . | encrypt db-config.tar

# Configuración, claves, Storage y Edge Functions. Sin los archivos vivos de Postgres.
tar -C / --exclude=opt/supabase/volumes/db/data -cf - \
  opt/supabase/.env opt/supabase/docker-compose.yml opt/supabase/.supabase-version \
  opt/supabase/volumes docker/traefik/dynamic/supabase.yml | encrypt archivos.tar

# Manifiesto sin secretos: sirve para comparar al ensayar la restauración.
{
  echo "fecha_utc=$stamp"
  echo "imagen_db=$(docker inspect "$DB_CONTAINER" --format '{{.Config.Image}}')"
  echo "--- filas por tabla (public, private, auth.users, storage.objects)"
  docker exec -i "$DB_CONTAINER" psql -U supabase_admin -d postgres -X -At -v ON_ERROR_STOP=1 <<'SQL'
select format('%s.%s=%s', schemaname, tablename,
  (xpath('/row/n/text()', query_to_xml(format('select count(*) n from %I.%I', schemaname, tablename), false, true, '')))[1])
from pg_tables
where schemaname in ('public', 'private') or (schemaname, tablename) in (('auth', 'users'), ('storage', 'objects'))
order by 1;
SQL
  echo "politicas_public=$(docker exec "$DB_CONTAINER" psql -U supabase_admin -d postgres -X -At -c "select count(*) from pg_policies where schemaname='public'")"
} > "$parts/MANIFIESTO.txt"

( cd "$parts" && sha256sum -- *.age MANIFIESTO.txt > SHA256SUMS )

tar -C "$work" -cf "$work/$name.tar" "$name"
mv -- "$work/$name.tar" "$final"
( cd "$OUT_DIR" && sha256sum -- "$name.tar" > "$name.tar.sha256" )

echo "$final"
