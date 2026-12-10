#!/usr/bin/env bash
# Backup lógico do banco (formato custom, comprimido) com soma de verificação.
# Uso: scripts/backup.sh <url-do-banco> <diretorio-de-destino>
set -euo pipefail
URL="${1:?uso: backup.sh <url-do-banco> <diretorio-de-destino>}"
DESTINO="${2:?informe o diretório de destino}"
mkdir -p "$DESTINO"
ARQUIVO="$DESTINO/meunier-$(date -u +%Y%m%dT%H%M%SZ).dump"
pg_dump --format=custom --no-owner --file="$ARQUIVO" "$URL"
sha256sum "$ARQUIVO" > "$ARQUIVO.sha256"
echo "$ARQUIVO"
