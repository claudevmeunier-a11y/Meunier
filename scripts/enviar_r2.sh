#!/usr/bin/env bash
# Envia um arquivo ao bucket, baixa de volta e confere a soma.
# Uso: scripts/enviar_r2.sh <arquivo> <chave-no-bucket>   (chave: letras, números, ponto, hífen)
set -euo pipefail
ARQUIVO="${1:?uso: enviar_r2.sh <arquivo> <chave>}"
CHAVE="${2:?informe a chave no bucket}"
[[ "$CHAVE" =~ ^[A-Za-z0-9._-]+$ ]] || { echo "chave inválida: $CHAVE" >&2; exit 1; }
. "$(dirname "$0")/r2.sh"
# Todo envio passa pelo limite (4 = só alerta; 3 = recusa).
"$(dirname "$0")/limite_r2.sh" "$(stat -c %s "$ARQUIVO")" || { COD=$?; [ "$COD" -eq 4 ] || exit "$COD"; }
SOMA="$(sha256sum "$ARQUIVO" | cut -d' ' -f1)"
r2 "$SOMA" -T "$ARQUIVO" "$R2_ENDPOINT/$R2_BUCKET/$CHAVE" >/dev/null
VOLTA="$(r2 "$R2_VAZIO" "$R2_ENDPOINT/$R2_BUCKET/$CHAVE" | sha256sum | cut -d' ' -f1)"
[ "$VOLTA" = "$SOMA" ] || { echo "falha no envio: a cópia no bucket difere ($CHAVE)" >&2; exit 1; }
echo "enviado e conferido: $CHAVE"
