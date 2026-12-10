# Backup e recuperação

## Política (spec seção 17)
- Diário: banco de dados (e documentos, quando existirem na Fase 4).
- Cópia independente semanal.
- Retenção mensal de longo prazo, conforme política.
- Teste trimestral de restauração.
- RPO e RTO: a definir após a escolha do armazenamento externo.

## Como funciona
- `scripts/backup.sh`: `pg_dump` em formato custom, **cifrado** com AES-256 (PBKDF2, 200 mil iterações), com soma SHA-256.
- `scripts/backup_rotina.sh`: gera o backup, confirma que ele decifra e tem conteúdo legível, e remove arquivos além da retenção (14 dias por padrão).
- `scripts/restaurar.sh`: verifica a soma antes de decifrar e restaurar.
- A chave é `MEUNIER_CHAVE_BACKUP`, mantida fora do repositório. **Sem a chave, o backup não é recuperável.** Guarde uma cópia separada e segura.
- Testado em `tests/backup.test.ts`: geração, restauração em outra base, comparação de contagens, recusa sem chave, retenção e adulteração.

## Armazenamento externo (Cloudflare R2, nível gratuito)
- Bucket privado `meunier-backups`, na conta padrão.
- Envio pela API com token de permissão de edição só no R2. O token fica no proxy de rede, não no repositório.
- Defina `R2_ACCOUNT_ID` e `R2_BUCKET` para ativar o envio na rotina.
- Teste realizado: envio e remoção de objeto de teste funcionaram.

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
- **Armazenamento externo:** Cloudflare R2, nível gratuito (até 10 GB). Conta e bucket privado a criar pelo proprietário. Envio automático a implementar após a criação. Ao ultrapassar o limite, só contratar o plano pago com nova autorização expressa.
- **Agendamento** diário em ambiente de produção (depende da infraestrutura escolhida).
- **Cópia semanal independente** e retenção mensal.
- **Backup de documentos** (Fase 4).
- Teste de restauração em ambiente separado de produção.
