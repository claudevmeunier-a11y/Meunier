#!/usr/bin/env bash
# Rotina diária: gera o backup, confirma que ele abre e remove arquivos além da retenção.
# Uso: scripts/backup_rotina.sh <url-do-banco> <diretorio-de-destino> [dias-de-retencao=14]
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
URL="${1:?uso: backup_rotina.sh <url> <destino> [dias]}"
DESTINO="${2:?informe o diretório de destino}"
DIAS="${3:-14}"
: "${MEUNIER_CHAVE_BACKUP:?defina MEUNIER_CHAVE_BACKUP}"

ARQUIVO="$("$HERE/backup.sh" "$URL" "$DESTINO")"

# Verificação: o backup decifra e a lista de conteúdo pode ser lida.
TEMP="$(mktemp)"
trap 'rm -f "$TEMP"' EXIT
chmod 600 "$TEMP"
openssl enc -d -aes-256-cbc -pbkdf2 -iter 200000 -pass env:MEUNIER_CHAVE_BACKUP -in "$ARQUIVO" -out "$TEMP"
pg_restore --list "$TEMP" >/dev/null

if [ -n "${R2_BUCKET:-}" ]; then
  # Perto do limite (4) ainda envia; acima dele (3) ou em falha, para.
  "$HERE/limite_r2.sh" "$(stat -c %s "$ARQUIVO")" || [ $? -eq 4 ]
  "$HERE/enviar_r2.sh" "$ARQUIVO" "$(basename "$ARQUIVO")"
  "$HERE/enviar_r2.sh" "$ARQUIVO.sha256" "$(basename "$ARQUIVO").sha256"
fi

find "$DESTINO" -maxdepth 1 -name 'meunier-*.dump.enc*' -mtime +"$DIAS" -print -delete
echo "ok: $ARQUIVO"
