#!/usr/bin/env bash
# Copia diaria del catálogo en el VPS. Se instala en /opt/catalogo/ (ver docs/CATALOGO_PROPIO.md).
#   copiar.sh                        todas las tiendas, de a dos
#   copiar.sh jumbo exito            solo esas
#   copiar.sh --ensayo jumbo         copia y muestra el resumen, sin tocar la base
#
# Las tiendas las consulta un contenedor sin claves, sin acceso a la red de Supabase y con recursos
# limitados. La base se escribe desde aquí, una tienda a la vez y cada una en su transacción.
set -euo pipefail
umask 077

BASE_DIR="/opt/catalogo"
IMAGE="node:22-alpine"
TIENDAS=(jumbo olimpica exito carulla pricesmart d1)

sql() { docker exec -i supabase-db psql -U postgres -d postgres -X -q -At -v ON_ERROR_STOP=1 "$@"; }

nodo() { # nombre, límite de tiempo, carpeta de trabajo, red, comando…
  local nombre="$1" limite="$2" dir="$3" red="$4"; shift 4
  docker rm -f "$nombre" >/dev/null 2>&1 || true   # restos de una pasada cortada
  # La limpieza diaria del VPS borra las imágenes sin contenedor: `revisor-precios-imagen`
  # conserva la de Node. Si faltara, falla (--pull never).
  timeout "$limite" docker run --rm --pull never --name "$nombre" --network "$red" \
    --memory 768m --cpus 0.5 --pids-limit 128 --read-only --cap-drop ALL \
    --security-opt no-new-privileges --user 65534:65534 \
    -v "$BASE_DIR/app:/app:ro" -v "$dir:/datos" "$IMAGE" node "$@" </dev/null
}

una_tienda() {
  local tienda="$1" ensayo="$2" dir resumen estado skus antes cargado
  dir="$(mktemp -d "$BASE_DIR/trabajo.XXXXXX")"
  trap 'docker rm -f "catalogo-'"$tienda"'" >/dev/null 2>&1 || true; rm -rf "'"$dir"'"' EXIT
  chown 65534:65534 "$dir"

  local guion=sync-vtex.mjs
  [ "$tienda" != pricesmart ] || guion=sync-bloomreach.mjs
  nodo "catalogo-$tienda" 40m "$dir" bridge "/app/scripts/catalogo/$guion" "$tienda" /datos > "$dir.log" 2>&1 \
    || { echo "$tienda: la copia no terminó"; tail -3 "$dir.log"; rm -f "$dir.log"; return 1; }
  resumen="$(tail -1 "$dir.log")"; rm -f "$dir.log"
  echo "$tienda: ${resumen:0:700}"
  nodo "catalogo-$tienda" 5m "$dir" none /app/scripts/catalogo/repartir.mjs /datos
  estado=0; grep -q '"completa": true' "$dir/resumen.json" || estado=1
  [ "$ensayo" = 0 ] || { echo "$tienda: ENSAYO, no se guardó nada"; return "$estado"; }

  # Si la tienda responde con muchas menos referencias de lo normal, algo anda mal de su lado:
  # se conserva lo anterior, que deja de mostrarse solo a los 3 días.
  skus="$(sed -n 's/^ *"skus": \([0-9]*\),*$/\1/p' "$dir/resumen.json")"
  antes="$(sql -c "select coalesce((select filas from catalogo.sincronizaciones where tienda_id = '$tienda' and estado = 'completa' order by fin desc limit 1), 0)" </dev/null)"
  if [ "${skus:-0}" -lt $((antes * 7 / 10)) ]; then
    echo "$tienda: trajo ${skus:-0} referencias y la última copia completa tenía $antes. No se guarda."
    return 1
  fi

  nodo "catalogo-$tienda" 5m "$dir" none /app/scripts/catalogo/cargar-local.mjs /datos --sql
  # De a una: dos cargas a la vez se estorban al rehacer la vitrina.
  exec 8>"$BASE_DIR/.carga.lock"; flock -w 900 8
  # En una variable: dentro de echo, un fallo de la base pasaría por bueno.
  cargado="$(sql < "$dir/carga.sql" | tail -1)" || { echo "$tienda: la base rechazó la carga; se conserva lo anterior"; return 1; }
  echo "$tienda: productos|con categoría|ofertas|activas|precios = $cargado"
  return "$estado"
}

ensayo=0
if [ "${1:-}" = --una ]; then una_tienda "$2" "$3"; exit; fi
if [ "${1:-}" = --ensayo ]; then ensayo=1; shift; fi
[ $# -eq 0 ] || TIENDAS=("$@")
for tienda in "${TIENDAS[@]}"; do
  [[ "$tienda" =~ ^[a-z0-9]+$ ]] || { echo "Tienda no válida: $tienda" >&2; exit 1; }
done

exec 9>"$BASE_DIR/.lock"
flock -n 9 || { echo "Ya hay una copia en curso" >&2; exit 1; }
rm -rf "$BASE_DIR"/trabajo.*   # restos de una pasada cortada

estado=0
printf '%s\n' "${TIENDAS[@]}" | xargs -P 2 -I{} "$0" --una {} "$ensayo" || estado=1
if [ "$ensayo" = 0 ]; then
  # Cada noche se reescriben casi todas las ofertas: sin esto las tablas crecen de más.
  sql -c 'vacuum (analyze) catalogo.ofertas' -c 'vacuum (analyze) catalogo.precios' -c 'vacuum (analyze) catalogo.productos' </dev/null
  sql -c "select 'al día: ' || coalesce(string_agg(tienda_id, ', '), 'ninguna') from (select tienda_id from catalogo.sincronizaciones where estado = 'completa' group by 1 having max(fin) > now() - interval '3 days' order by 1) x" \
      -c "select 'base: ' || pg_size_pretty(pg_database_size('postgres')) || ', vitrina: ' || (select count(*) from catalogo.vitrina)" </dev/null
fi
[ "$estado" = 0 ] || echo "ATENCIÓN: al menos una tienda no quedó completa." >&2
exit "$estado"
