#!/usr/bin/env bash
# Lista o bucket inteiro, uma linha "tamanho chave" por objeto.
set -euo pipefail
. "$(dirname "$0")/r2.sh"
TOKEN=""
while :; do
  CONSULTA="list-type=2"
  [ -n "$TOKEN" ] && CONSULTA="continuation-token=$TOKEN&$CONSULTA"
  XML="$(r2 "$R2_VAZIO" "$R2_ENDPOINT/$R2_BUCKET?$CONSULTA")"
  # Primeira linha da saída: o token da próxima página (vazio no fim).
  SAIDA="$(printf '%s' "$XML" | python3 -I -c '
import sys,urllib.parse,xml.etree.ElementTree as E
r=E.fromstring(sys.stdin.read())
ns=r.tag[:r.tag.index("}")+1] if r.tag.startswith("{") else ""
if r.tag!=ns+"ListBucketResult": sys.exit("falha ao listar o bucket")
print(urllib.parse.quote(r.findtext(ns+"NextContinuationToken") or "",safe=""))
for o in r.findall(ns+"Contents"): print(o.findtext(ns+"Size"),o.findtext(ns+"Key"))
')"
  TOKEN="$(printf '%s\n' "$SAIDA" | head -n 1)"
  printf '%s\n' "$SAIDA" | tail -n +2
  [ -n "$TOKEN" ] || break
done
