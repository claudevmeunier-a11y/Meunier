#!/usr/bin/env bash
# Backup lógico cifrado (AES-256, PBKDF2) com soma SHA-256.
# Uso: scripts/backup.sh <url-do-banco> <diretorio-de-destino>
# Requer MEUNIER_CHAVE_BACKUP no ambiente. Sem ela, nada é gerado.
set -euo pipefail
URL="${1:?uso: backup.sh <url-do-banco> <diretorio-de-destino>}"
DESTINO="${2:?informe o diretório de destino}"
: "${MEUNIER_CHAVE_BACKUP:?defina MEUNIER_CHAVE_BACKUP (os backups são cifrados)}"
mkdir -p "$DESTINO"
ARQUIVO="$DESTINO/meunier-$(date -u +%Y%m%dT%H%M%SZ).dump.enc"
pg_dump --format=custom --no-owner "$URL" \
  | openssl enc -aes-256-cbc -pbkdf2 -iter 200000 -salt -pass env:MEUNIER_CHAVE_BACKUP -out "$ARQUIVO"
sha256sum "$ARQUIVO" > "$ARQUIVO.sha256"
echo "$ARQUIVO"
