# Registro de atividades (ChatGPT, Claude Code e demais desenvolvedores)

Uma entrada por atividade concluída, mais recente no topo. Modelo em [AGENTS.md](../AGENTS.md).

### 2026-12-22 — Claude Code — Estrutura de colaboração ChatGPT + Claude Code
- Atividade: criação dos documentos de colaboração e das regras comuns para as IAs.
- Arquivos modificados: AGENTS.md, CLAUDE.md, README.md, ROADMAP.md; `ARQUITETURA.md` e `CHANGELOG.md` movidos para `docs/` (a raiz guarda um aviso); novos `docs/REGRAS_DE_NEGOCIO.md`, `STATUS_PROJETO.md`, `HOMOLOGACAO.md`, `PENDENCIAS.md`, `REGISTRO_ATIVIDADES.md`, `INTEGRACAO_OPENAI.md`.
- Decisões técnicas: GitHub como fonte única; um ramo por atividade com prefixo do agente; merge só com autorização; nenhum código ou regra de negócio alterado.
- Testes realizados: `npm test` e `npm run typecheck`.
- Resultado da publicação: pull request aberto, aguardando autorização.
- Pendências e próxima etapa: proprietário avaliar a integração com a OpenAI e o banco de homologação.

### 2026-12-17 — Claude Code — Food Truck e Agenda Oficial
- Atividade: confirmar agendamento direto no dia (PR #24); vínculo de eventos antigos pelo telefone (PR #25).
- Testes realizados: suíte completa e typecheck. Resultado: publicados, deploy ok.
