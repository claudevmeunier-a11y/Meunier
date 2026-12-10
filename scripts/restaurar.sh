#!/usr/bin/env bash
# Restaura um backup após verificar a soma de integridade.
# Uso: scripts/restaurar.sh <arquivo.dump> <url-do-banco-destino>
set -euo pipefail
ARQUIVO="${1:?uso: restaurar.sh <arquivo.dump> <url-do-banco-destino>}"
URL="${2:?informe a URL do banco de destino}"
sha256sum -c "$ARQUIVO.sha256" >/dev/null
pg_restore --no-owner --exit-on-error --dbname="$URL" "$ARQUIVO"
echo "restaurado: $ARQUIVO"
