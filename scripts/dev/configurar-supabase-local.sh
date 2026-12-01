#!/usr/bin/env bash
# Activa el modo Supabase SOLO en este equipo, escribiendo .env.local (fuera de Git).
# Toma del VPS la clave pública "anon" (nunca la service_role) y no la muestra.
# Para volver a Firebase: borra .env.local y reinicia el servidor.
set -euo pipefail
umask 077
cd "$(dirname "$0")/../.."

git check-ignore -q .env.local || { echo ".env.local no está ignorado por Git; no se escribe." >&2; exit 1; }
[ ! -e .env.local ] || { echo "Ya existe .env.local; no se sobrescribe." >&2; exit 1; }

anon="$(ssh -o IdentityAgent=none -o BatchMode=yes -o ConnectTimeout=15 vps-fala \
  "grep '^ANON_KEY=' /opt/supabase/.env | cut -d= -f2-" | tr -d '\r\n"')"
[ -n "$anon" ] || { echo "No se pudo leer la clave anon." >&2; exit 1; }

printf 'PUBLIC_AUTH_PROVIDER=supabase\nPUBLIC_SUPABASE_URL=https://srv1760223.hstgr.cloud\nPUBLIC_SUPABASE_ANON_KEY=%s\n' "$anon" > .env.local
echo "LISTO: modo Supabase activado solo en esta carpeta."
