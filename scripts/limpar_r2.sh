#!/usr/bin/env bash
# Retenção no bucket: cópias diárias por N dias (padrão 14) e mensais por 400 dias (12 meses).
# Outros arquivos nunca são apagados. Uso: scripts/limpar_r2.sh [dias-das-diarias]
set -euo pipefail
. "$(dirname "$0")/r2.sh"
DIARIAS="$(date -u -d "${1:-14} days ago" +%Y%m%d)"
MENSAIS="$(date -u -d "400 days ago" +%Y%m%d)"
LISTA="$("$(dirname "$0")/listar_r2.sh")"
ULTIMA="$(printf '%s\n' "$LISTA" | awk '$2 ~ /^meunier-.*\.dump\.enc$/ {print $2}' | sort | tail -n 1)"
printf '%s\n' "$LISTA" | while read -r _ CHAVE; do
  [[ "$CHAVE" =~ ^(mensal-)?meunier-([0-9]{8})T[0-9]{6}Z\.dump\.enc(\.sha256)?$ ]] || continue
  LIMITE="$DIARIAS"; [ -z "${BASH_REMATCH[1]}" ] || LIMITE="$MENSAIS"
  [[ "${BASH_REMATCH[2]}" < "$LIMITE" ]] || continue
  [ -z "$ULTIMA" ] || [ "${CHAVE%.sha256}" != "$ULTIMA" ] || continue
  r2 "$R2_VAZIO" -X DELETE "$R2_ENDPOINT/$R2_BUCKET/$CHAVE" >/dev/null
  echo "apagado: $CHAVE"
done
