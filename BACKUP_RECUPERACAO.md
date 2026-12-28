# Backup e recuperação

## Política (spec seção 17)
- Diário: banco de dados (e documentos, quando existirem na Fase 4).
- Cópia independente semanal.
- Retenção mensal de longo prazo, conforme política.
- Teste trimestral de restauração.
- RPO (perda máxima aceita): **24 horas** com a cópia diária; até 6 horas atrás, o próprio Neon permite voltar a qualquer instante.
- RTO (tempo para voltar ao ar): meta de **4 horas**. Ainda não medido com cópia real.
- Criptografia: AES-256 antes de sair do GitHub Actions; a chave fica só nos segredos e numa cópia guardada pelo proprietário.
- Acesso: somente o proprietário (GitHub, Cloudflare e Neon). O token do R2 vale só para o bucket `meunier-backups`.
- Falha: a ação abre (ou comenta) a issue "Backup diário falhou" no GitHub, além do e-mail do próprio GitHub.
- As cópias mensais não são apagadas; rever o prazo de guarda (LGPD) antes de um ano.

## Como funciona
- `scripts/backup.sh`: `pg_dump` em formato custom, **cifrado** com AES-256 (PBKDF2, 200 mil iterações), com soma SHA-256.
- `scripts/backup_rotina.sh`: gera o backup, confirma que ele decifra e tem conteúdo legível, e remove arquivos além da retenção (14 dias por padrão).
- `scripts/restaurar.sh`: verifica a soma antes de decifrar e restaurar.
- A chave é `MEUNIER_CHAVE_BACKUP`, mantida fora do repositório. **Sem a chave, o backup não é recuperável.** Guarde uma cópia separada e segura.
- Testado em `tests/backup.test.ts`: geração, restauração em outra base, comparação de contagens, recusa sem chave, retenção e adulteração.

## Rotina automática (GitHub Actions)
`.github/workflows/backup.yml` roda todo dia às 02:17 (Brasília): copia o banco de produção, cifra,
confere que a cópia abre e envia ao bucket privado `meunier-backups` (Cloudflare R2, nível gratuito,
até 10 GB). Cópias diárias (`meunier-…`) ficam 14 dias; a do dia 1º ganha uma cópia `mensal-meunier-…`,
que não é apagada. Se falhar, o GitHub avisa por e-mail quem cuida da rotina; conferir também a aba
Actions de tempos em tempos (o GitHub pode desligar agendamentos de repositório sem atividade).

### Configuração (uma vez, pelo proprietário)
GitHub → repositório → Settings → Secrets and variables → Actions → New repository secret:

| Segredo | O que é |
|---|---|
| `BACKUP_DATABASE_URL` | Neon → Connect: ramo `production`, papel `neondb_owner`, **sem** "Connection pooling" |
| `MEUNIER_CHAVE_BACKUP` | Senha longa e aleatória. Guardar cópia fora do GitHub: sem ela a cópia não abre |
| `R2_TOKEN` | Cloudflare → R2 → Manage API tokens: permissão de leitura e escrita de objetos, só no bucket `meunier-backups` |

Depois: Actions → Backup diário → Run workflow, e conferir que o arquivo apareceu no bucket.

Guardar também a `MEUNIER_CHAVE_CIFRA` da Vercel: sem ela os documentos cifrados dentro do banco não são lidos.

### Restaurar
1. No R2, baixar o arquivo `.dump.enc` e o `.sha256` para a mesma pasta. Se for cópia mensal, tirar o
   `mensal-` do nome dos dois.
2. Criar um banco **novo** (PostgreSQL 18) com os papéis `meunier_app` e `meunier_plataforma`.
3. Nessa pasta: `MEUNIER_CHAVE_BACKUP=… …/scripts/restaurar.sh <arquivo> <url-do-banco-novo>`.

## Uso
```bash
export MEUNIER_CHAVE_BACKUP='...'
scripts/backup_rotina.sh "$DATABASE_OWNER_URL" ./backups 14
scripts/restaurar.sh ./backups/meunier-AAAAMMDDTHHMMSSZ.dump.enc "$URL_DESTINO"
```
Após restaurar em um novo cluster, verifique os papéis de banco (`meunier_app`, `meunier_plataforma`) e reaplique as senhas com as variáveis correspondentes.

## Teste trimestral de restauração
1. Baixar o backup mais recente da cópia externa.
2. Verificar a soma (`sha256sum -c`).
3. Restaurar em base separada, nunca na produção.
4. Comparar contagens de `plataforma.organizacoes`, `identidade.usuarios` e `auditoria.eventos` com o registro do backup.
5. Registrar o resultado no CHANGELOG.

## Pendências
- Cadastrar os três segredos e rodar a primeira cópia.
- **Testar a restauração de uma cópia real** em base separada (depois, a cada três meses).
- RPO atual previsto: 24 horas. O Neon, sozinho, permite voltar só 6 horas.
- Backup de documentos fora do banco (Fase 4).
