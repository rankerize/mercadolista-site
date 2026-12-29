#!/usr/bin/env bash
# Arma lo que se copia a /opt/catalogo/. Uso: scripts/catalogo/vps/empaquetar.sh <salida.tar.gz>
# Publicar en main no actualiza el VPS: hay que repetir esto al cambiar los guiones o los mapeos.
set -euo pipefail
salida="$(cd "$(dirname "${1:?falta la salida}")" && pwd)/$(basename "$1")"
cd "$(dirname "$0")/../../.."
tmp="$(mktemp -d)"; trap 'rm -rf "$tmp"' EXIT
mkdir -p "$tmp/app/scripts/catalogo" "$tmp/app/src/data" "$tmp/app/taxonomia"
cp scripts/catalogo/{sync-vtex,sync-bloomreach,tiendas,repartir,reparto,cargar-local}.mjs "$tmp/app/scripts/catalogo/"
cp src/data/taxco-tree.json "$tmp/app/src/data/"
cp taxonomia/mapeo-*-taxco.csv "$tmp/app/taxonomia/"
cp scripts/catalogo/vps/copiar.sh scripts/catalogo/vps/catalogo.{service,timer} "$tmp/"
# En Windows los archivos salen con CRLF y el VPS no arranca así.
find "$tmp" -type f -exec sed -i 's/\r$//' {} +
chmod -R u=rwX,go=rX "$tmp"; chmod 755 "$tmp/copiar.sh"
COPYFILE_DISABLE=1 tar --no-xattrs -C "$tmp" -czf "$salida" app copiar.sh catalogo.service catalogo.timer
