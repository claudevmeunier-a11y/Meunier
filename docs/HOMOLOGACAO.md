# Homologação — testes realizados e resultados

## Como homologar
1. **Automático**: `npm test` (recria `meunier_test` com dados sintéticos e aplica todas as migrações) e `npm run typecheck`. A CI do GitHub roda os dois em cada pull request.
2. **Pré-visualização**: cada pull request gera um deploy de pré-visualização na Vercel. Conferir as telas alteradas no celular e no computador.
3. **Produção**: após o merge autorizado, conferir o status do deploy e uma verificação rápida da tela alterada no site.

Nunca usar dados reais nos testes. Contas de demonstração locais usam o domínio `@demo.invalid`.

## Banco de homologação
- Ramo `homologacao` do Neon (criado em 22/12/2026 só com a estrutura, sem dados reais; processamento mínimo de 0,25).
- Preparar ou zerar: GitHub → Actions → "Preparar homologação" → Run workflow, digitando `ZERAR HOMOLOGACAO`. A ação aplica as migrações, cria dados fictícios (`@demo.invalid`) e recusa o banco de produção.
- Segredos do GitHub (Settings → Secrets and variables → Actions): `HOMOLOGACAO_DATABASE_OWNER_URL`, `HOMOLOGACAO_APP_SENHA`, `HOMOLOGACAO_PLATAFORMA_SENHA`, `HOMOLOGACAO_CHAVE_CIFRA`. Nunca no código.
- A trava da ação recusa o endpoint de produção `ep-plain-night-bejfgrap`. Se o banco de produção mudar de endpoint, atualizar `PRODUCAO_ENDPOINT` no workflow.
- Vercel, ambiente **Preview**: `DATABASE_URL` (papel meunier_app no ramo homologacao), `DATABASE_PLATAFORMA_URL`, `MEUNIER_CHAVE_CIFRA` (a mesma do segredo) e `MEUNIER_ORG_ID` (mostrado no fim da ação).

## Registro
| Data | Agente | Atividade / PR | Testes | Resultado |
|---|---|---|---|---|
| 17/12/2026 | Claude Code | #24 Food Truck: confirmar agendamento no dia | 114 arquivos de teste ok; typecheck ok; tela conferida no celular (390 px) | Publicado. Agendamento ponta a ponta não testado localmente (sem credenciais do Google) |
| 17/12/2026 | Claude Code | #25 Agenda: vínculo por telefone | 570 testes ok (6 ignorados); typecheck ok | Publicado, deploy ok |
| 22/12/2026 | Claude Code | #149 Estrutura de colaboração ChatGPT + Claude Code | `npm test` e typecheck | Publicado |
| 22/12/2026 | Claude Code | Ação "Preparar homologação" | YAML validado; ainda não executada (aguarda segredos) | Ver PR |

| 27/12/2026 | ChatGPT | Controle de frota: importação segura e layout | `npm test`: 1139 aprovados, 6 ignorados (187 arquivos, PostgreSQL 17 local); typecheck e build ok; fluxo real sintético completo/parcial/atualizado com preservação, 1280/390/320 px, sem overflow horizontal | Homologação, sem produção |
| 27/12/2026 | ChatGPT | Frota: indicador líquido positivo | `npm test`: 1140 aprovados, 6 ignorados (187 arquivos); typecheck e build ok; navegador local com custo e receita líquidos positivos, sem overflow em 390 px | Homologação, sem produção |
| 27/12/2026 | ChatGPT | Frota: cartão na tela inicial administrativa | 1141 testes aprovados, 6 ignorados (187 arquivos); typecheck/build ok; login sintético e clique no cartão em 390 px; sem permissão, cartão ausente e acesso negado | Homologação |

| 27/12/2026 | ChatGPT | Food Truck: e-mail e retirada de entrega residencial | 1145 testes aprovados, 6 ignorados (187 arquivos); typecheck/build ok; navegador com Administrador sintético em 390 px, endereço atualizado, duplicidade recusada e campo ausente | Homologação |
| 27/12/2026 | ChatGPT | Início Administrativo piloto | 1148 aprovados, 6 ignorados (188 arquivos); typecheck e build ok; login sintético, agenda hoje/amanhã, claro 1440–320 px, escuro 1280/390/320 px, links e revogação de acesso | Homologação, sem produção |
| 27/12/2026 | ChatGPT | Ficha Food Truck: retirar indicador de aceite | 1150 aprovados, 6 ignorados; typecheck/build ok; ficha sintética 1280/390/320 px, ciência obrigatória em duas datas e servidor recusou submissão sem aceite | Homologação, sem produção |
