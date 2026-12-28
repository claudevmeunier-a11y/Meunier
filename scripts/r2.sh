#!/usr/bin/env bash
# Funções do Cloudflare R2 pela API compatível com S3 (assinatura SigV4 do curl). Usado com "source".
# Credencial: chave de acesso restrita ao bucket (Object Read & Write), sem permissão administrativa.
: "${R2_BUCKET:?defina R2_BUCKET}"
: "${R2_ACCESS_KEY_ID:?defina R2_ACCESS_KEY_ID}"
: "${R2_SECRET_ACCESS_KEY:?defina R2_SECRET_ACCESS_KEY}"
R2_ENDPOINT="${R2_ENDPOINT:-https://${R2_ACCOUNT_ID:?defina R2_ACCOUNT_ID}.r2.cloudflarestorage.com}"

# r2 <sha256-do-corpo> <argumentos do curl...>  (a chave vai por arquivo de configuração, fora da lista de processos)
r2() {
  local soma="$1"; shift
  curl -sS --fail-with-body --max-time 600 --aws-sigv4 "aws:amz:auto:s3" \
    -K <(printf 'user = "%s:%s"\n' "$R2_ACCESS_KEY_ID" "$R2_SECRET_ACCESS_KEY") \
    -H "x-amz-content-sha256: $soma" "$@"
}
R2_VAZIO="e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
