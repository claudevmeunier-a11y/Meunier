#!/usr/bin/env bash
# Trava dos subagentes: recusa comandos que publicam, commitam ou acessam o banco remoto.
# É uma barreira contra engano, não substitui a proteção da main no GitHub.
cmd="$(node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{try{process.stdout.write(String(JSON.parse(s).tool_input?.command??""))}catch{process.exit(1)}})')" || {
  echo "Trava: não foi possível ler o comando." >&2
  exit 2
}
git_cmd='(^|[^[:alnum:]_-])git[[:space:]]([^;&|]*[[:space:]])?(push|commit|merge)([^[:alnum:]_-]|$)'
vercel_cmd='(^|[;&|[:space:]])vercel([[:space:]]*($|[;&|<>])|[[:space:]].*(deploy|--prod|promote))'
proibido="${git_cmd}|${vercel_cmd}|gh[[:space:]]+pr[[:space:]]+merge|gh[[:space:]]+api[[:space:]].*/merge|neon\.tech|neonctl"
if printf '%s' "$cmd" | grep -Eq "$proibido"; then
  echo "Trava dos subagentes: commit, push, merge, publicação e banco remoto são da sessão principal, com autorização do proprietário." >&2
  exit 2
fi
exit 0
