# MEUNIER — Plataforma de Gestão Integrada

Plataforma SaaS multi-tenant e white label para gestão de empreendimentos imobiliários e associativos.
Primeiro cliente de implantação: **Golden Park Ecolazer Residence**.

> Estado atual: **Fase 1 (fundação), somente backend**. Não há interface nem API HTTP ainda (Fase 2).
> Ver [ROADMAP.md](ROADMAP.md).

## Requisitos locais
- Node.js 22.9 ou superior
- PostgreSQL 16 em `localhost:5432`
- OpenSSL (para gerar a chave de cifra)

## Preparação
```bash
npm install
cp .env.example .env.test     # preencha as senhas e a chave (ver abaixo)
```
Gere a chave de cifra com `openssl rand -base64 32` e informe em `MEUNIER_CHAVE_CIFRA`.
Os arquivos `.env*` nunca são versionados.

## Comandos
| Comando | Função |
|---|---|
| `npm test` | Recria a base `meunier_test`, aplica as migrações e roda todos os testes |
| `npm run typecheck` | Checagem de tipos |
| `npm run migrar` | Aplica migrações pendentes na base indicada em `DATABASE_OWNER_URL` |
| `scripts/backup_rotina.sh <url> <dir> [dias]` | Gera backup cifrado, verifica e aplica retenção (ver [BACKUP_RECUPERACAO.md](BACKUP_RECUPERACAO.md)) |
| `scripts/restaurar.sh <arquivo> <url>` | Restaura backup após verificar integridade |

## Documentação
- [AGENTS.md](AGENTS.md): regras comuns para ChatGPT, Claude Code e demais desenvolvedores
- `docs/`: [REGRAS_DE_NEGOCIO](docs/REGRAS_DE_NEGOCIO.md), [STATUS_PROJETO](docs/STATUS_PROJETO.md), [HOMOLOGACAO](docs/HOMOLOGACAO.md), [PENDENCIAS](docs/PENDENCIAS.md), [REGISTRO_ATIVIDADES](docs/REGISTRO_ATIVIDADES.md), [INTEGRACAO_OPENAI](docs/INTEGRACAO_OPENAI.md)
- [CLAUDE.md](CLAUDE.md): instruções operacionais do projeto
- [PROMPT_MESTRE.md](PROMPT_MESTRE.md): especificação principal
- [ARQUITETURA.md](docs/ARQUITETURA.md), [BANCO_DE_DADOS.md](BANCO_DE_DADOS.md), [SEGURANCA.md](SEGURANCA.md)
- [BACKUP_RECUPERACAO.md](BACKUP_RECUPERACAO.md), [ROADMAP.md](ROADMAP.md), [CHANGELOG.md](docs/CHANGELOG.md)
- [MANUAL_ADMINISTRATIVO.md](MANUAL_ADMINISTRATIVO.md), [MANUAL_TRANSICAO.md](MANUAL_TRANSICAO.md)

## Site e administração do conteúdo (Fase 2)
- Para o site mostrar o conteúdo publicado, defina `MEUNIER_ORG_ID` (uuid da organização) e `DATABASE_URL` (papel `meunier_app`). Sem isso, o site usa o conteúdo padrão de `src/site/conteudo.ts`.
- Administração: `/entrar` e depois `/admin/conteudo`. Fluxo: salvar rascunho → enviar para revisão → outra pessoa publica.
