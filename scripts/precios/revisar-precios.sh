#!/usr/bin/env bash
# Revisión de precios en el VPS. Se instala en /opt/revisor-precios/.
#   --ensayo   consulta las tiendas y muestra el resultado, sin guardar nada
#   --todos    incluye los revisados hace poco (para probar)
#
# La base se lee y escribe aquí. Las tiendas las consulta un contenedor aparte,
# sin claves, sin acceso a la red de Supabase y con recursos limitados.
set -euo pipefail
umask 077

BASE_DIR="/opt/revisor-precios"
IMAGE="node:22-alpine"
MIN_HOURS=6         # no vuelve a revisar algo antes de este plazo (la pasada es diaria)
MAX_TARGETS=200     # tope de ofertas por pasada

dry_run=0
for arg in "$@"; do
  case "$arg" in
    --ensayo) dry_run=1 ;;
    --todos) MIN_HOURS=0 ;;
    *) echo "Opción desconocida: $arg" >&2; exit 1 ;;
  esac
done

exec 9>"$BASE_DIR/.lock"
flock -n 9 || { echo "Ya hay una revisión en curso" >&2; exit 1; }

sql() { docker exec -i supabase-db psql -U postgres -d postgres -X -At -v ON_ERROR_STOP=1 "$@"; }

targets="$(sql -v hours="$MIN_HOURS" -v max="$MAX_TARGETS" <<'SQL'
select coalesce(jsonb_agg(t), '[]'::jsonb) from (
  select p.store_id, min(p.product_name) as product_name, p.url, p.city,
         min(p.ean) as ean, jsonb_agg(p.id) as ids
  from public.tracked_products p
  cross join lateral (
    select max(h.checked_at) as last_check, count(*) as checks
    from public.price_history h where h.tracked_id = p.id) seen
  where :'hours'::int = 0 or seen.last_check is null
     or seen.last_check < now() - make_interval(hours => :'hours'::int)
  group by p.store_id, p.url, p.city
  order by min(seen.last_check) nulls first
  limit :'max'::int
) t;
SQL
)"

# La limpieza diaria del VPS (`docker image prune -a`) borra las imágenes sin contenedor:
# `revisor-precios-imagen`, creado y nunca iniciado, conserva la de Node. Si faltara,
# el revisor falla en vez de descargar algo por su cuenta (--pull never).
docker rm -f revisor-precios >/dev/null 2>&1 || true   # restos de una pasada cortada

report="$(printf '%s' "$targets" | timeout 20m docker run --rm -i --pull never \
  --name revisor-precios --memory 256m --cpus 0.5 --pids-limit 64 \
  --read-only --cap-drop ALL --security-opt no-new-privileges --user 65534:65534 \
  -v "$BASE_DIR/revisar-precios.mjs:/app/revisar-precios.mjs:ro" \
  "$IMAGE" node /app/revisar-precios.mjs)"

# Resumen y detalle para el registro (sin datos de usuarios).
sql -v report="$report" <<'SQL'
select 'resumen: ' || (:'report'::jsonb -> 'summary')::text;
select concat_ws(' | ', d ->> 'status', d ->> 'store_id', d ->> 'city', d ->> 'product_name',
                 d ->> 'price', d ->> 'message')
from jsonb_array_elements(:'report'::jsonb -> 'details') d;
SQL

if [ "$dry_run" = 1 ]; then
  echo "ENSAYO: no se guardó nada."
  exit 0
fi

sql -v report="$report" <<'SQL'
with inserted as (
  insert into public.price_history (tracked_id, price, list_price)
  select t.id, (r ->> 'price')::numeric, (r ->> 'list_price')::numeric
  from jsonb_array_elements(:'report'::jsonb -> 'results') r
  join public.tracked_products t on t.id = (r ->> 'id')::uuid
  returning 1)
select 'precios guardados: ' || count(*) from inserted;
SQL

# Si había ofertas y no se encontró ninguna, algo anda mal: termina con error.
ok="$(sql -v report="$report" <<'SQL'
select case when (:'report'::jsonb #>> '{summary,targets}')::int > 0
             and (:'report'::jsonb #>> '{summary,found}')::int = 0 then 'no' else 'si' end;
SQL
)"
[ "$ok" = si ] || { echo "No se encontró ningún precio: revisar el registro." >&2; exit 2; }
