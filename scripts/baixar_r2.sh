#!/usr/bin/env bash
# Baixa a cópia diária mais recente e a soma para o diretório. Uso: scripts/baixar_r2.sh <diretorio>
set -euo pipefail
. "$(dirname "$0")/r2.sh"
DESTINO="${1:?informe o diretório}"
LISTA="$("$(dirname "$0")/listar_r2.sh")"
CHAVE="$(printf '%s\n' "$LISTA" | awk '$2 ~ /^meunier-.*\.dump\.enc$/ {print $2}' | sort | tail -n 1)"
[ -n "$CHAVE" ] || { echo "nenhuma cópia no bucket" >&2; exit 1; }
for F in "$CHAVE" "$CHAVE.sha256"; do r2 "$R2_VAZIO" -o "$DESTINO/$F" "$R2_ENDPOINT/$R2_BUCKET/$F"; done
echo "$CHAVE"
