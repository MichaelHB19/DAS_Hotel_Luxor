#!/bin/sh
# RNF-0004: respaldo de BD_LUXOR. Uso: DATABASE_URL=... ./scripts/backup.sh [directorio] [días_de_retención]
set -eu
DIR="${1:-./respaldos}"; KEEP="${2:-14}"
mkdir -p "$DIR"
F="$DIR/luxor-$(date +%F).sql.gz"
pg_dump --no-owner --clean --if-exists "$DATABASE_URL" | gzip -9 > "$F.tmp" && mv "$F.tmp" "$F"
find "$DIR" -name 'luxor-*.sql.gz' -mtime +"$KEEP" -delete
echo "respaldo: $F"
