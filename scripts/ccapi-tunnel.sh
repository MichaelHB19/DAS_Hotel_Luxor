#!/usr/bin/env bash
# Túnel SSH hacia ccapi (Claude Code como API Anthropic) en el servidor Oracle.
# ccapi escucha solo en 127.0.0.1:18787 del servidor; el túnel lo expone en tu localhost.
#   ./scripts/ccapi-tunnel.sh          # primer plano
#   ./scripts/ccapi-tunnel.sh -f       # segundo plano
set -euo pipefail
HOST="${CCAPI_SSH_HOST:-oracle83}"
PORT="${CCAPI_PORT:-18787}"
exec ssh -N -o ExitOnForwardFailure=yes -o ServerAliveInterval=30 "${@}" -L "127.0.0.1:${PORT}:127.0.0.1:${PORT}" "$HOST"
