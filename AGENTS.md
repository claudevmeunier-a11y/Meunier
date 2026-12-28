# AGENTS.md — instruções gerais do projeto (todas as IAs e pessoas)

Projeto: **Site Golden – Sistema Integrado de Gestão da Associação Golden Park Ecolazer Residence** (plataforma MEUNIER).
Vale para ChatGPT (Codex), Claude Code e qualquer outro desenvolvedor. Orientações específicas do Claude Code: [CLAUDE.md](CLAUDE.md).
Especificação principal: [PROMPT_MESTRE.md](PROMPT_MESTRE.md). Em conflito, a especificação prevalece.

## Fonte única de referência
O GitHub (`claudevmeunier-a11y/Meunier`, ramo `main`) é a única fonte de verdade. Nada combinado fora do repositório vale até estar registrado aqui ou em `docs/`.

| Item | Valor |
|---|---|
| Domínio oficial | https://goldenpark.eco.br |
| Hospedagem | Vercel (deploy automático do `main`; pré-visualização por pull request) |
| Banco | Neon PostgreSQL (produção). Desenvolvimento e testes em PostgreSQL local |
| Ambientes | Desenvolvimento (local) · Homologação (pré-visualização da Vercel por PR) · Produção (`main`) |

## Documentos obrigatórios
| Documento | Conteúdo |
|---|---|
| [docs/ARQUITETURA.md](docs/ARQUITETURA.md) | Arquitetura do sistema |
| [docs/REGRAS_DE_NEGOCIO.md](docs/REGRAS_DE_NEGOCIO.md) | Regras aprovadas pela administração |
| [docs/STATUS_PROJETO.md](docs/STATUS_PROJETO.md) | Andamento dos módulos |
| [docs/HOMOLOGACAO.md](docs/HOMOLOGACAO.md) | Testes realizados e resultados |
| [docs/CHANGELOG.md](docs/CHANGELOG.md) | Histórico das alterações |
| [docs/PENDENCIAS.md](docs/PENDENCIAS.md) | Atividades pendentes |
| [docs/REGISTRO_ATIVIDADES.md](docs/REGISTRO_ATIVIDADES.md) | Registro de cada atividade concluída, por agente |

Demais referências: [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md), [BANCO_DE_DADOS.md](BANCO_DE_DADOS.md), [SEGURANCA.md](SEGURANCA.md), [PRODUCAO.md](PRODUCAO.md), [ROADMAP.md](ROADMAP.md).

## Antes de começar qualquer atividade
1. `git pull` no `main` e ler os commits recentes: `git log -20 --format="%h %an %ad %s" --date=short`.
2. Ler `docs/PENDENCIAS.md`, `docs/STATUS_PROJETO.md` e as últimas entradas de `docs/REGISTRO_ATIVIDADES.md` (o que o outro agente fez e deixou pendente).
3. Conferir se não há pull request aberto mexendo nos mesmos arquivos (`gh pr list`).

## Como trabalhar
- Um ramo por atividade, com prefixo do agente: `chatgpt/<assunto>` ou `claude/<assunto>`. Nunca trabalhar direto no `main`.
- Integrar por pull request. Antes de abrir, atualizar o ramo com o `main` e resolver conflitos **mantendo as alterações dos dois lados**. Nunca usar `push --force` no `main` nem descartar commits de outro desenvolvedor.
- `npm test` e `npm run typecheck` precisam passar antes do commit e do merge (a CI também roda).
- Publicar em produção (merge no `main`) só com autorização expressa do proprietário.
- Migração no banco de produção é alteração crítica: só com autorização expressa, uma migração por transação, registrando em `schema_migrations`.

## Ao concluir cada atividade
Atualizar, no mesmo pull request:
- `docs/CHANGELOG.md` (o que mudou, em linguagem simples);
- `docs/REGISTRO_ATIVIDADES.md` (modelo abaixo);
- `docs/PENDENCIAS.md`, `docs/STATUS_PROJETO.md`, `docs/HOMOLOGACAO.md` e `docs/REGRAS_DE_NEGOCIO.md` quando forem afetados.

Modelo de registro:
```
### AAAA-MM-DD — <agente> — <título>
- Atividade:
- Arquivos modificados:
- Decisões técnicas:
- Testes realizados:
- Resultado da publicação: (PR nº, merge sim/não, deploy ok/falhou)
- Pendências e próxima etapa:
```

## Demandas pelo GitHub (ChatGPT e Claude Code)
1. **Uma issue por demanda**, pelo modelo "Demanda", com origem, responsável, objetivo e critérios de aceitação. Antes de criar, buscar se já existe.
2. **Etiquetas:** uma de cada grupo `responsavel:`, `origem:`, `estado:` e `area:`.
3. **Posse:** quem marca `estado:em-andamento` é o único a alterar aqueles arquivos. Antes, conferir issues em andamento e pull requests abertos. Havendo conflito, parar e marcar `estado:aguarda-dono`.
4. **Ramo:** `claude/<assunto>` ou `chatgpt/<assunto>`.
5. **Entrega:** pull request ligado à issue (`Refs #n`), com testes e documentação.
6. **Revisão cruzada:** o outro agente revisa e assina o comentário com o próprio nome. A revisão não substitui a aprovação.
7. **Aprovação humana obrigatória:** merge, publicação e migração em produção só com o "sim" expresso do proprietário.
8. **Registro:** `docs/REGISTRO_ATIVIDADES.md`, como descrito acima.
9. **Sigilo:** issues e pull requests são públicos enquanto o repositório for público. Sem dados pessoais, valores, segredos ou detalhes de falha de segurança.
10. **Lançamentos financeiros** (caixa, saldo, pagamentos) em produção não são tarefa de agente de tecnologia e exigem responsável único definido pelo proprietário.

Uma issue nova não aciona nenhum agente sozinha: o proprietário pede, ou o agente a lê ao começar o trabalho.

**Tecnologia x operação:** o Sistema Meunier cuida da plataforma. Os agentes operacionais do Golden Park terão orquestrador próprio e pedem mudanças por issue.

## Segurança e governança
- Não sobrescrever alterações de outros desenvolvedores.
- Não usar dados fictícios em indicadores de produção. Dados sintéticos só em desenvolvimento e testes; nunca dados reais nos testes.
- Preservar os registros existentes (auditoria é só de inclusão; nada de apagar histórico).
- Não expor nem versionar senhas, tokens, chaves de API ou strings de conexão. Segredos ficam nas variáveis de ambiente da Vercel e em `.env*` locais (não versionados).
- Respeitar permissões (validadas no servidor), isolamento por organização (RLS) e trilha de auditoria.
- Manter a identidade visual oficial do Golden Park ([DESIGN_SYSTEM.md](DESIGN_SYSTEM.md)).
- Não alterar regras de negócio aprovadas sem autorização; não recriar o sistema.
- Não contratar serviço pago nem criar conta em terceiros sem autorização expressa.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
