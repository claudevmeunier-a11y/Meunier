#!/usr/bin/env bash
# Apaga do bucket as cópias diárias ("meunier-AAAAMMDDT...") mais antigas que a retenção.
# As cópias mensais ("mensal-...") e quaisquer outros arquivos nunca são apagados.
# Uso: scripts/limpar_r2.sh [dias-de-retencao=14]
# Requer R2_ACCOUNT_ID e R2_BUCKET; R2_TOKEN como em enviar_r2.sh.
set -euo pipefail
DIAS="${1:-14}"
: "${R2_ACCOUNT_ID:?defina R2_ACCOUNT_ID}"
: "${R2_BUCKET:?defina R2_BUCKET}"
BASE="https://api.cloudflare.com/client/v4/accounts/$R2_ACCOUNT_ID/r2/buckets/$R2_BUCKET/objects"
AUTORIZACAO=()
[ -n "${R2_TOKEN:-}" ] && AUTORIZACAO=(-H "Authorization: Bearer $R2_TOKEN")
LIMITE="$(date -u -d "$DIAS days ago" +%Y%m%d)"

LISTA="$(curl -sS "${AUTORIZACAO[@]}" --fail-with-body --max-time 60 "$BASE?prefix=meunier-&per_page=1000")"
VELHOS="$(echo "$LISTA" | LIMITE="$LIMITE" python3 -c '
import json,os,re,sys
r=json.load(sys.stdin)
if not r.get("success"): sys.exit("falha ao listar o bucket")
for o in r["result"]:
    m=re.fullmatch(r"meunier-(\d{8})T\d{6}Z\.dump\.enc(\.sha256)?",o["key"])
    if m and m.group(1)<os.environ["LIMITE"]: print(o["key"])
')"
for CHAVE in $VELHOS; do
  curl -sS "${AUTORIZACAO[@]}" --fail-with-body --max-time 60 -X DELETE "$BASE/$CHAVE" | grep -q '"success": *true' || { echo "falha ao apagar $CHAVE" >&2; exit 1; }
  echo "apagado: $CHAVE"
done
