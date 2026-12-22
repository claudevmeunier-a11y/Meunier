# Homologação — testes realizados e resultados

## Como homologar
1. **Automático**: `npm test` (recria `meunier_test` com dados sintéticos e aplica todas as migrações) e `npm run typecheck`. A CI do GitHub roda os dois em cada pull request.
2. **Pré-visualização**: cada pull request gera um deploy de pré-visualização na Vercel. Conferir as telas alteradas no celular e no computador.
3. **Produção**: após o merge autorizado, conferir o status do deploy e uma verificação rápida da tela alterada no site.

Nunca usar dados reais nos testes. Contas de demonstração locais usam o domínio `@demo.invalid`.

## Registro
| Data | Agente | Atividade / PR | Testes | Resultado |
|---|---|---|---|---|
| 17/12/2026 | Claude Code | #24 Food Truck: confirmar agendamento no dia | 114 arquivos de teste ok; typecheck ok; tela conferida no celular (390 px) | Publicado. Agendamento ponta a ponta não testado localmente (sem credenciais do Google) |
| 17/12/2026 | Claude Code | #25 Agenda: vínculo por telefone | 570 testes ok (6 ignorados); typecheck ok | Publicado, deploy ok |
| 22/12/2026 | Claude Code | Estrutura de colaboração ChatGPT + Claude Code (só documentação) | `npm test` e typecheck | Ver PR |
