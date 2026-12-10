#!/usr/bin/env bash
# Restaura um backup cifrado após verificar a soma de integridade.
# Uso: scripts/restaurar.sh <arquivo.dump.enc> <url-do-banco-destino>
set -euo pipefail
ARQUIVO="${1:?uso: restaurar.sh <arquivo.dump.enc> <url-do-banco-destino>}"
URL="${2:?informe a URL do banco de destino}"
: "${MEUNIER_CHAVE_BACKUP:?defina MEUNIER_CHAVE_BACKUP}"
sha256sum -c "$ARQUIVO.sha256" >/dev/null
TEMP="$(mktemp)"
trap 'rm -f "$TEMP"' EXIT
chmod 600 "$TEMP"
openssl enc -d -aes-256-cbc -pbkdf2 -iter 200000 -pass env:MEUNIER_CHAVE_BACKUP -in "$ARQUIVO" -out "$TEMP"
pg_restore --no-owner --exit-on-error --dbname="$URL" "$TEMP"
echo "restaurado: $ARQUIVO"
