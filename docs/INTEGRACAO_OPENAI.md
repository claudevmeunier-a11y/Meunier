# Avaliação: comunicação programática entre Claude Code e modelos da OpenAI

Situação: **decidido em 22/12/2026 pelo proprietário: opção A (colaboração pelo GitHub)**. Opções B e C não implementadas. Qualquer opção paga só com autorização expressa do proprietário.

## Opções de arquitetura

| Opção | Como funciona | Custo adicional | Recomendação |
|---|---|---|---|
| A. Colaboração pelo GitHub | ChatGPT (Codex ligado ao repositório) e Claude Code trabalham em ramos e pull requests, guiados por AGENTS.md e `docs/`. Cada um lê o que o outro registrou. | Nenhum além das assinaturas já existentes | **Adotar agora** (já preparada) |
| B. Revisão cruzada automática na CI | Uma GitHub Action envia o diff de cada pull request à API da OpenAI e publica um comentário de revisão. | Por uso da API | Avaliar depois de algumas semanas com a opção A |
| C. Ferramenta MCP para o Claude Code | Um servidor MCP pequeno expõe uma ferramenta "consultar OpenAI"; o Claude Code pede uma segunda opinião durante o trabalho. | Por uso da API | Só se houver necessidade real de consulta em tempo real |

## Requisitos de segurança (opções B e C)
- Chave da OpenAI só em segredo do GitHub (Actions) ou variável de ambiente local; nunca no repositório nem em logs.
- Enviar apenas código e diffs. Nunca dados de produção, dados pessoais de moradores, `.env` ou strings de conexão.
- Projeto dedicado na OpenAI com **limite de gasto mensal** e chave restrita a esse projeto; rotação periódica.
- A IA revisora só comenta; não faz commit nem merge. Decisão final continua com o proprietário.
- Política de retenção de dados da OpenAI conferida antes de ativar (LGPD).

## Custos estimados (opções B e C)
A API cobra por milhão de tokens, sem mensalidade. Os preços mudam com frequência; confirmar na página oficial de preços da OpenAI antes de decidir.
Exemplo de revisão de um pull request médio: cerca de 30 mil tokens de entrada e 3 mil de saída.
- Modelo intermediário (≈ US$ 2 entrada / US$ 10–12 saída por milhão): ≈ US$ 0,10 por revisão.
- Modelo topo de linha (≈ US$ 8–10 entrada / US$ 40–50 saída por milhão): ≈ US$ 0,40 por revisão.
Com 100 pull requests por mês: **≈ US$ 10 a US$ 40/mês**. Limite de gasto sugerido para começar: US$ 20/mês.

## Próximo passo
Proprietário decide se mantém só a opção A ou autoriza um piloto da opção B com limite de gasto.
