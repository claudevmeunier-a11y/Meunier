# Backup e recuperação

## Política proposta (spec seção 17)
- Diário: banco e documentos.
- Cópia independente semanal.
- Retenção mensal de longo prazo, conforme política.
- Teste de restauração trimestral.
- RPO e RTO: **a definir** após escolha do armazenamento externo.

## Estado atual (Fase 1)
- `scripts/backup.sh`: `pg_dump` em formato custom, com soma SHA-256.
- `scripts/restaurar.sh`: verifica a soma antes de restaurar.
- Testado em `tests/backup.test.ts`: backup, restauração em outra base e comparação de contagens.
- Ainda **não** há agendamento, armazenamento externo nem backup de arquivos (documentos da Fase 4).

## Procedimento manual
```bash
scripts/backup.sh "$DATABASE_OWNER_URL" ./backups
scripts/restaurar.sh ./backups/meunier-AAAAMMDDTHHMMSSZ.dump "$URL_DESTINO"
```
Após restaurar em um novo cluster, verificar os papéis de banco (`meunier_app`, `meunier_plataforma`) e reaplicar senhas com as variáveis de ambiente correspondentes.

## Teste trimestral de restauração (procedimento)
1. Baixar o backup mais recente da cópia externa.
2. Verificar a soma (`sha256sum -c`).
3. Restaurar em base separada (nunca na produção).
4. Comparar contagens de `plataforma.organizacoes`, `identidade.usuarios` e `auditoria.eventos` com o registro do backup.
5. Registrar o resultado no CHANGELOG.

## Pendências
- Escolher o local de armazenamento externo e validar custo.
- Agendar backup diário e cópia semanal.
- Backup de arquivos quando houver documentos (Fase 4).
- Teste de restauração em ambiente separado de produção.
