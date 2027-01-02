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
- Cópias mensais guardadas por 12 meses.

## Como funciona
- `scripts/backup.sh`: `pg_dump` em formato custom, **cifrado** com AES-256 (PBKDF2, 200 mil iterações), com soma SHA-256.
- `scripts/backup_rotina.sh`: gera o backup, confirma que ele decifra e tem conteúdo legível, e remove arquivos além da retenção (14 dias por padrão).
- `scripts/restaurar.sh`: verifica a soma antes de decifrar e restaurar.
- A chave é `MEUNIER_CHAVE_BACKUP`, mantida fora do repositório. **Sem a chave, o backup não é recuperável.** Guarde uma cópia separada e segura.
- Testado em `tests/backup.test.ts`: geração, restauração em outra base, comparação de contagens, recusa sem chave, retenção e adulteração.

## Rotina automática (GitHub Actions)
`.github/workflows/backup.yml` roda todo dia às 02:17 (Brasília): copia o banco, cifra, confere que a cópia abre,
envia ao bucket privado `meunier-backups` pela API S3 do R2 e baixa de volta para conferir a soma.

**Limites:** diárias por 14 dias; mensais (dia 1º) por 12 meses; alerta (issue) acima de 5 GB; não envia acima de
8 GB (franquia gratuita: 10 GB). O total soma todos os objetos do bucket (diárias, mensais e arquivos `.sha256`),
e cada envio é conferido antes. A cópia diária mais recente nunca é apagada. Ligar também o aviso de cobrança na Cloudflare (Notifications → Billing).

### Configuração (uma vez, pelo proprietário)
1. **Neon:** executar `scripts/criar_papel_backup.sql` no SQL Editor (ramo `production`), com senha longa.
2. **Cloudflare:** R2 → Manage API tokens → permissão **Object Read & Write**, **somente** no bucket `meunier-backups`.
   Nunca "Admin". Anotar Access Key ID e Secret Access Key.
3. **GitHub:** Settings → Environments → New environment `backup` → *Deployment branches and tags* →
   *Selected branches and tags* → adicionar somente `main`. Só então cadastrar em **Environment secrets** os quatro:

| Segredo | O que é |
|---|---|
| `BACKUP_DATABASE_URL` | Conexão do ramo `production` com o papel `meunier_backup`, **sem** "Connection pooling" |
| `R2_ACCESS_KEY_ID` | Do passo 2 |
| `R2_SECRET_ACCESS_KEY` | Do passo 2 |
| `MEUNIER_CHAVE_BACKUP` | A mesma já gerada (cópia guardada fora do GitHub) |

   Depois **apagar** `MEUNIER_CHAVE_BACKUP` (e `R2_TOKEN` e `BACKUP_DATABASE_URL`, se existirem) de *Repository secrets*:
   segredo de repositório é visível a workflow de qualquer ramo.

O antigo `R2_TOKEN` não é mais usado. Os planos continuam gratuitos (GitHub com repositório público, R2, Neon, Vercel).
Guardar também a `MEUNIER_CHAVE_CIFRA` da Vercel.

4. Depois de o código estar na `main`: Actions → **Backup diário** → Run workflow; em seguida **Testar restauração**.
   O segundo restaura a cópia num banco descartável e não imprime dados. Repetir a cada três meses.

### Restaurar de verdade
1. Baixar do R2 o `.dump.enc` e o `.sha256` (cópia mensal: tirar o `mensal-` do nome dos dois).
2. Criar um banco **novo** (PostgreSQL 18) com os papéis `meunier_app` e `meunier_plataforma`.
3. `MEUNIER_CHAVE_BACKUP=… scripts/restaurar.sh <arquivo> <url-do-banco-novo>`.

## Uso
```bash
export MEUNIER_CHAVE_BACKUP='...'
scripts/backup_rotina.sh "$DATABASE_OWNER_URL" ./backups 14
scripts/restaurar.sh ./backups/meunier-AAAAMMDDTHHMMSSZ.dump.enc "$URL_DESTINO"
```
Após restaurar em um novo cluster, verifique os papéis de banco (`meunier_app`, `meunier_plataforma`) e reaplique as senhas com as variáveis correspondentes.

## Pendências
- Proprietário cadastrar o papel no Neon e os segredos; autorizar a publicação.
- Primeira cópia e primeiro teste de restauração com dados reais (nunca executados).
