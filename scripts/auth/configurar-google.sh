#!/usr/bin/env bash
# Activa el inicio de sesión con Google en el Supabase autoalojado.
# Se instala en el VPS y lo ejecuta una persona en una terminal:
#   ssh -t vps-fala /opt/supabase-admin/configurar-google.sh
#
# El secreto se escribe sin mostrarse y nunca se pasa como argumento de un proceso.
set -Eeuo pipefail
umask 077

cd /opt/supabase
PROJECT_NUMBER="900019888316"   # proyecto de Google `mercadologo`
DEV_REDIRECT="http://localhost:3001/**"

# Dos formas de entrada:
#   interactiva:  ssh -t vps-fala /opt/supabase-admin/configurar-google.sh
#   archivo JSON: ssh vps-fala /opt/supabase-admin/configurar-google.sh --json < client_secret_….json
# Con --check solo se valida la entrada y no se cambia nada.
from_json=0
check_only=0
for arg in "$@"; do
  case "$arg" in
    --json) from_json=1 ;;
    --check) check_only=1 ;;
    *) echo "Opción desconocida: $arg" >&2; exit 1 ;;
  esac
done

if [ "$from_json" = 1 ]; then
  [ ! -t 0 ] || { echo "Con --json hay que enviar el archivo por la entrada estándar." >&2; exit 1; }
  # El JSON entra por stdin: no se guarda en el VPS ni aparece como argumento.
  parsed="$(python3 -I -c '
import json, sys
try:
    web = json.load(sys.stdin)["web"]
    if web["project_id"] != "mercadologo":
        sys.exit("El archivo es de otro proyecto de Google.")
    if "https://srv1760223.hstgr.cloud/auth/v1/callback" not in web.get("redirect_uris", []):
        sys.exit("Al cliente le falta la dirección de retorno de Supabase.")
    print(web["client_id"])
    print(web["client_secret"])
except (ValueError, KeyError, TypeError):
    sys.exit("El archivo no es un JSON de cliente web de Google.")
')" || { echo "No se cambió nada." >&2; exit 1; }
  { read -r client_id; read -r client_secret; } <<< "$parsed"
  unset parsed
else
  [ -t 0 ] || { echo "Ejecútalo en una terminal interactiva (ssh -t)." >&2; exit 1; }
  echo "1/2  Pega el ID de cliente y pulsa Enter:"
  read -r client_id
fi
client_id="${client_id//[[:space:]]/}"
if [[ ! "$client_id" =~ ^[0-9]+-[a-z0-9]+\.apps\.googleusercontent\.com$ ]]; then
  echo "Eso no parece un ID de cliente (termina en .apps.googleusercontent.com). No se cambió nada." >&2
  exit 1
fi
if [[ "$client_id" != "$PROJECT_NUMBER"-* ]]; then
  echo "Ese cliente es de OTRO proyecto de Google. Créalo en 'mercadologo'. No se cambió nada." >&2
  exit 1
fi

if [ "$from_json" = 0 ]; then
  echo "2/2  Pega el SECRETO y pulsa Enter (no se verá nada al pegarlo):"
  read -rs client_secret
  echo
fi
client_secret="${client_secret//[[:space:]]/}"
if [[ ! "$client_secret" =~ ^[A-Za-z0-9_-]{20,}$ ]]; then
  echo "El secreto no tiene el formato esperado. No se cambió nada." >&2
  exit 1
fi
if [ "$check_only" = 1 ]; then
  echo "Entrada válida. Modo de comprobación: no se cambió nada."
  exit 0
fi

stamp="$(date -u +%Y%m%dT%H%M%SZ)"
env_backup=".env.bak-google-$stamp"
compose_backup="docker-compose.yml.bak-google-$stamp"
cp -p .env "$env_backup"
cp -p docker-compose.yml "$compose_backup"

done_ok=0
restore() {
  [ "$done_ok" = 1 ] && return
  echo "Algo falló: restaurando la configuración anterior..." >&2
  cp -p "$env_backup" .env
  cp -p "$compose_backup" docker-compose.yml
  docker compose up -d --no-deps --pull never auth >&2 || true
}
trap restore EXIT

sed -i -E '/^#?[[:space:]]*(GOOGLE_ENABLED|GOOGLE_CLIENT_ID|GOOGLE_SECRET)=/d' .env
# printf es interno de bash: el secreto no aparece en la lista de procesos.
printf '\nGOOGLE_ENABLED=true\nGOOGLE_CLIENT_ID=%s\nGOOGLE_SECRET=%s\n' "$client_id" "$client_secret" >> .env
unset client_secret

# Permite volver a la app local durante el desarrollo. Quitar antes de producción.
sed -i -E "s|^ADDITIONAL_REDIRECT_URLS=[[:space:]]*$|ADDITIONAL_REDIRECT_URLS=$DEV_REDIRECT|" .env

sed -i -E 's/^([[:space:]]*)# (GOTRUE_EXTERNAL_GOOGLE_(ENABLED|CLIENT_ID|SECRET|REDIRECT_URI):)/\1\2/' docker-compose.yml
active="$(grep -cE '^[[:space:]]*GOTRUE_EXTERNAL_GOOGLE_(ENABLED|CLIENT_ID|SECRET|REDIRECT_URI):' docker-compose.yml)"
[ "$active" = 4 ] || { echo "No se activaron las 4 líneas esperadas." >&2; exit 1; }
docker compose config --quiet

echo "Aplicando (solo se recrea el servicio de autenticación)..."
docker compose up -d --no-deps --pull never auth

status=""
for _ in $(seq 1 30); do
  status="$(docker inspect supabase-auth --format '{{.State.Health.Status}}' 2>/dev/null || true)"
  [ "$status" = healthy ] && break
  sleep 3
done
[ "$status" = healthy ] || { echo "El servicio de autenticación no quedó healthy." >&2; exit 1; }

anon="$(grep '^ANON_KEY=' .env | cut -d= -f2- | tr -d '"\r')"
enabled=0
for _ in $(seq 1 10); do
  if curl -s --max-time 10 -H "apikey: $anon" http://127.0.0.1:8000/auth/v1/settings | grep -qE '"google":[[:space:]]*true'; then
    enabled=1; break
  fi
  sleep 3
done
[ "$enabled" = 1 ] || { echo "La autenticación no informa Google como activo." >&2; exit 1; }

done_ok=1
echo
echo "LISTO: Google quedó activado en Supabase."
echo "Todavía falta probar un inicio de sesión real."
