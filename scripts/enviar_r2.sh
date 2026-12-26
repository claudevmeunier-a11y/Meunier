#!/usr/bin/env bash
# Envia um arquivo ao bucket do Cloudflare R2 pela API.
# Autenticação: usa R2_TOKEN se estiver no ambiente (GitHub Actions); sem ele, conta com o proxy de rede.
# Nenhum token fica neste script nem no repositório.
# Uso: scripts/enviar_r2.sh <arquivo> <chave-no-bucket>
# Requer R2_ACCOUNT_ID e R2_BUCKET (identificadores, não são segredos).
set -euo pipefail
ARQUIVO="${1:?uso: enviar_r2.sh <arquivo> <chave>}"
CHAVE="${2:?informe a chave no bucket}"
: "${R2_ACCOUNT_ID:?defina R2_ACCOUNT_ID}"
: "${R2_BUCKET:?defina R2_BUCKET}"
CHAVE_CODIFICADA="$(python3 -c 'import sys,urllib.parse;print(urllib.parse.quote(sys.argv[1],safe=""))' "$CHAVE")"
URL="https://api.cloudflare.com/client/v4/accounts/$R2_ACCOUNT_ID/r2/buckets/$R2_BUCKET/objects/$CHAVE_CODIFICADA"
AUTORIZACAO=()
[ -n "${R2_TOKEN:-}" ] && AUTORIZACAO=(-H "Authorization: Bearer $R2_TOKEN")
RESPOSTA="$(curl -sS "${AUTORIZACAO[@]}" --fail-with-body --max-time 600 -X PUT -H "Content-Type: application/octet-stream" --data-binary "@$ARQUIVO" "$URL")"
echo "$RESPOSTA" | grep -q '"success":true' || { echo "falha no envio: $RESPOSTA" >&2; exit 1; }
echo "enviado: $CHAVE"
