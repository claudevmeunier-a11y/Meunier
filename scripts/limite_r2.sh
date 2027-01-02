#!/usr/bin/env bash
# Mantém o bucket dentro da franquia gratuita (10 GB).
# Uso: scripts/limite_r2.sh [bytes-a-enviar]. Saída: 0 ok; 4 perto do limite (alerta); 3 estouraria (não enviar).
set -euo pipefail
NOVOS="${1:-0}"
ALERTA="${R2_ALERTA_BYTES:-5000000000}"
MAXIMO="${R2_MAXIMO_BYTES:-8000000000}"
LISTA="$("$(dirname "$0")/listar_r2.sh")"
TOTAL="$(printf '%s\n' "$LISTA" | awk -v n="$NOVOS" '{s+=$1} END {printf "%.0f", s+n}')"
echo "uso do bucket: $((TOTAL / 1000000)) MB"
[ "$TOTAL" -le "$MAXIMO" ] || { echo "limite de armazenamento excedido" >&2; exit 3; }
[ "$TOTAL" -le "$ALERTA" ] || exit 4
