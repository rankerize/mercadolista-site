#!/usr/bin/env bash
# Actualización de búsquedas guardadas en el VPS. Se instala en /opt/busquedas/.
#   --ensayo   consulta las tiendas y muestra el resumen, sin guardar nada
#   --solo N   procesa solo los primeros N (para probar)
#
# La base se lee y escribe aquí. Las tiendas las consulta un contenedor aparte,
# sin claves, sin acceso a la red de Supabase y con recursos limitados.
set -euo pipefail
umask 077

BASE_DIR="/opt/busquedas"
IMAGE="node:22-alpine"
MAX_TARGETS=600     # tope de páginas por pasada

dry_run=0
only=0
while [ $# -gt 0 ]; do
  case "$1" in
    --ensayo) dry_run=1 ;;
    --solo) only="${2:?falta el número}"; shift ;;
    *) echo "Opción desconocida: $1" >&2; exit 1 ;;
  esac
  shift
done

exec 9>"$BASE_DIR/.lock"
flock -n 9 || { echo "Ya hay una actualización en curso" >&2; exit 1; }

sql() { docker exec -i supabase-db psql -U postgres -d postgres -X -q -At -v ON_ERROR_STOP=1 "$@"; }

work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT

# Lo buscado en las últimas dos semanas, lo más repetido primero. Se vuelve categoría
# pública lo que se buscó al menos 3 veces en 2 días distintos del último mes.
sql > "$work/entrada.json" <<'SQL'
with recent as (
  select slug, city, min(query) as query,
         case when bool_or(kind = 'busqueda') then 'busqueda' else 'categoria' end as kind,
         sum(hits) filter (where day > current_date - 14) as hits_recent,
         coalesce(sum(hits) filter (where kind = 'busqueda'), 0) as searches,
         count(distinct day) filter (where kind = 'busqueda') as days
  from public.search_terms
  where day > current_date - 30
  group by slug, city)
select json_build_object('logged', coalesce(json_agg(t), '[]'::json)) from (
  select slug, city, query, kind, (searches >= 3 and days >= 2) as promoted
  from recent
  where hits_recent > 0
  order by (searches >= 3 and days >= 2) desc, hits_recent desc
  limit 400
) t;
SQL

# La limpieza diaria del VPS (`docker image prune -a`) borra las imágenes sin contenedor:
# `revisor-precios-imagen` conserva la de Node. Si faltara, falla (--pull never).
docker rm -f busquedas >/dev/null 2>&1 || true   # restos de una pasada cortada

status=0
timeout 60m docker run --rm -i --pull never \
  --name busquedas --memory 512m --cpus 1 --pids-limit 128 \
  --read-only --cap-drop ALL --security-opt no-new-privileges --user 65534:65534 \
  -e MAX_TARGETS="$MAX_TARGETS" -e ONLY="$only" \
  -v "$BASE_DIR/actualizar.mjs:/app/actualizar.mjs:ro" \
  "$IMAGE" node /app/actualizar.mjs < "$work/entrada.json" > "$work/salida" || status=$?

grep '^{"slug"' "$work/salida" > "$work/filas" || true
filas="$(wc -l < "$work/filas" | tr -d ' ')"
echo "páginas obtenidas: $filas"

if [ "$dry_run" = 1 ]; then
  echo "ENSAYO: no se guardó nada."
  exit "$status"
fi
[ "$filas" -gt 0 ] || { echo "No se obtuvo nada: se conserva lo anterior." >&2; exit 2; }

{
  cat <<'SQL'
begin;
create temp table entrada (doc jsonb) on commit drop;
copy entrada (doc) from stdin with (format csv, quote e'\x01', delimiter e'\x02');
SQL
  cat "$work/filas"
  cat <<'SQL'
\.
with escritas as (
  insert into public.search_pages as p (slug, city, title, query, origin, offers, stores, variants,
    offers_count, stores_count, min_price, indexable, refreshed_at)
  select r.slug, r.city, r.title, r.query, r.origin, r.offers, r.stores, r.variants,
    r.offers_count, r.stores_count, r.min_price, r.indexable, now()
  from entrada e, jsonb_to_record(e.doc) as r(slug text, city text, title text, query text, origin text,
    offers jsonb, stores jsonb, variants jsonb, offers_count int, stores_count int, min_price numeric,
    indexable boolean)
  on conflict (slug, city) do update set
    title = excluded.title, query = excluded.query, origin = excluded.origin, offers = excluded.offers,
    stores = excluded.stores, variants = excluded.variants, offers_count = excluded.offers_count,
    stores_count = excluded.stores_count, min_price = excluded.min_price,
    indexable = excluded.indexable, refreshed_at = excluded.refreshed_at
  returning 1)
select 'guardadas: ' || count(*) from escritas;
-- Lo que lleva una semana sin actualizarse ya no se muestra; el registro se guarda 90 días.
delete from public.search_pages where refreshed_at < now() - interval '7 days';
delete from public.search_terms where day < current_date - 90;
commit;
SELECT 'total en la base: ' || count(*) || ' páginas, ' || pg_size_pretty(pg_total_relation_size('public.search_pages'))
from public.search_pages;
SQL
} | sql

exit "$status"
