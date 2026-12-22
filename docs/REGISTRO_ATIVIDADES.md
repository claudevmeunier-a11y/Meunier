# Registro de atividades (ChatGPT, Claude Code e demais desenvolvedores)

Uma entrada por atividade concluída, mais recente no topo. Modelo em [AGENTS.md](../AGENTS.md).

### 2026-12-22 — Claude Code — Banco de homologação
- Atividade: ramo `homologacao` criado no Neon só com a estrutura (sem dados reais); apagados os ramos `teste-modalidade-food-truck-20261221` e `teste-reconciliacao-agenda-20261221` (cópias com dados reais), com autorização; ação manual "Preparar homologação".
- Arquivos modificados: `.github/workflows/preparar-homologacao.yml`, docs/HOMOLOGACAO.md, docs/PENDENCIAS.md, docs/CHANGELOG.md.
- Decisões técnicas: processamento mínimo (0,25) no ramo; a ação recusa o endpoint de produção e exige confirmação digitada; segredos só no GitHub (o proxy desta sessão não permite gravá-los, então o proprietário cadastra).
- Testes realizados: YAML validado; a ação não foi executada.
- Resultado da publicação: PR aberto.
- Pendências e próxima etapa: segredos, rodar a ação, variáveis Preview na Vercel.

### 2026-12-22 — Claude Code — Estrutura de colaboração ChatGPT + Claude Code
- Atividade: criação dos documentos de colaboração e das regras comuns para as IAs.
- Arquivos modificados: AGENTS.md, CLAUDE.md, README.md, ROADMAP.md; `ARQUITETURA.md` e `CHANGELOG.md` movidos para `docs/` (a raiz guarda um aviso); novos `docs/REGRAS_DE_NEGOCIO.md`, `STATUS_PROJETO.md`, `HOMOLOGACAO.md`, `PENDENCIAS.md`, `REGISTRO_ATIVIDADES.md`, `INTEGRACAO_OPENAI.md`.
- Decisões técnicas: GitHub como fonte única; um ramo por atividade com prefixo do agente; merge só com autorização; nenhum código ou regra de negócio alterado.
- Testes realizados: `npm test` e `npm run typecheck`.
- Resultado da publicação: PR #149 publicado em 22/12/2026 com autorização. Proprietário escolheu a opção A (sem integração paga com a OpenAI).
- Pendências e próxima etapa: banco de homologação separado.

### 2026-12-17 — Claude Code — Food Truck e Agenda Oficial
- Atividade: confirmar agendamento direto no dia (PR #24); vínculo de eventos antigos pelo telefone (PR #25).
- Testes realizados: suíte completa e typecheck. Resultado: publicados, deploy ok.
