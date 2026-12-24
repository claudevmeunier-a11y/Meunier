# Especificação — Reclassificação financeira (fase 1)

Status: proposta, aguardando aprovação de fase.
Origem: revisão dos 15 relatórios da Siscar (ago/2025 a out/2026) e proposta de plano de contas da Associação.

## Problema

O demonstrativo da Siscar registra apenas a natureza do gasto (a conta contábil). Não registra onde o gasto foi usado nem com qual recurso foi pago. São 157 contas em uso, com duplicidades, e custeio misturado com investimento e com transferências entre contas da própria Associação.

Consequências práticas: o resultado mensal não distingue um mês de obra de um mês de descontrole; não há resposta para "quanto custou a academia"; e não se calcula se a taxa associativa cobre o custo de operar.

## Decisão

A Siscar mantém o plano de contas e a forma de trabalhar atuais. A reclassificação acontece no MEUNIER, na importação do demonstrativo mensal. Nenhum trabalho novo para a contabilidade.

## Escopo da fase 1

Entra:

- Tabelas de referência: plano de contas proposto, centros de custo, origens de recurso e o de-para das 157 contas atuais.
- Classificação automática na importação do PDF, pela conta de origem.
- Separação em blocos: custeio, investimento, financiamento e contas de passagem.
- Provisionamento de despesas anuais (cálculo, não lançamento).
- Indicadores derivados, com destaque para a cobertura da taxa sobre o custeio.
- Reprocessamento dos meses já carregados.
- Apresentação no portal do morador e na tela da administração.

Não entra (fase 2):

- Marcação de centro de custo e origem no momento da autorização da despesa.
- Conta-projeto por obra com acompanhamento de orçamento.
- Rateio de energia e água por medidor.

## Modelo de dados

Quatro tabelas novas em `financeiro`, todas com `organizacao_id`, RLS habilitado com `FORCE`, policy `isolamento` e acesso por `comOrganizacao(...)`:

- `financeiro.plano_contas` — `codigo` (texto, PK com a organização), `nome`, `bloco` (`custeio` | `investimento` | `financiamento` | `passagem` | `receita` | `transferencia`), `agrupamento`, `observacao`, `ativo`.
- `financeiro.centros_custo` — `codigo`, `nome`, `descricao`, `ativo`.
- `financeiro.origens_recurso` — `codigo`, `nome`, `finalidade`, `regra`.
- `financeiro.de_para_contas` — `conta_origem` (o nome exato como vem no PDF, PK com a organização), `codigo_destino` (referencia `plano_contas`), `centro_custo_padrao` (referencia `centros_custo`), `observacao`.

As quatro são carregadas por migração, a partir da planilha da proposta. Alterações posteriores exigem `financeiro.lancar` e são auditadas.

## Classificação na importação

`interpretarDemonstrativo` hoje devolve grupos e itens como vêm no PDF. Acrescenta-se uma etapa `classificar(demonstrativo, dePara)` que, para cada item:

1. Resolve `conta_origem` no de-para e devolve `codigo_destino`, `bloco` e `centro_custo_padrao`.
2. Soma os itens que caem no mesmo `codigo_destino` (é assim que 157 viram 55).
3. Mantém o valor original e a conta de origem na linha, para rastreabilidade.

**Conta não mapeada não pode passar em silêncio.** A importação não falha, mas a competência é marcada com pendência de classificação, o item fica em `3.9.99 — A classificar`, e a tela da administração mostra o aviso com o nome da conta nova. Quem tem `financeiro.lancar` resolve a pendência apontando o destino, o que grava a linha no de-para para os meses seguintes.

Regra de integridade: a soma dos valores classificados tem de ser igual à soma dos valores do demonstrativo original, em centavos. Divergência recusa a importação.

## Provisionamento

Tabela `financeiro.despesas_anuais` com as contas sujeitas a provisionamento (IPTU, 13º, férias, seguros, IPVA) e o valor anual orçado. O demonstrativo gerencial mostra 1/12 ao mês; o demonstrativo de caixa continua mostrando o pagamento no mês em que ocorreu.

Os dois convivem: o extrato é caixa, a leitura gerencial é competência. A tela deixa explícito qual das duas está sendo exibida.

## Indicadores

Calculados por competência, a partir dos blocos:

- **Cobertura da taxa** = taxa associativa líquida ÷ custeio do mês. Abaixo de 100% a taxa não cobre o custo de operar. Em outubro de 2026: 88%.
- **Custeio por unidade** = custeio ÷ 657.
- **Composição do mês**: custeio, investimento e financiamento em percentual.
- **Investimento acumulado por centro de custo**, no exercício.

## Apresentação

Portal do morador: o painel Financeiro passa a mostrar a composição por bloco antes do detalhe, e o acumulado por área. Mantém a regra de LGPD — itens de pessoal que identificariam um funcionário entram agregados.

Administração: a tela Financeiro ganha a lista de pendências de classificação e a visão por centro de custo.

## Reprocessamento

Os meses já carregados são reprocessados pela nova classificação, em migração idempotente, preservando o que foi publicado. O resultado é conferido contra os valores atuais: os totais mensais não podem mudar, apenas a forma de agrupar.

## Permissões e auditoria

- Ler a classificação: `financeiro.ver`.
- Alterar o de-para e resolver pendências: `financeiro.lancar`.
- Publicar a competência: `financeiro.aprovar_fechamento`.

A segregação atual permanece: quem envia não publica. Toda alteração do de-para é registrada em auditoria, na mesma transação, com a conta de origem, o destino anterior e o novo.

## Testes

- Classificação das 157 contas conhecidas, com os totais dos 15 meses conferidos linha a linha.
- Conta desconhecida gera pendência e não quebra a importação.
- Soma classificada igual à soma original, em centavos.
- Isolamento por organização nas quatro tabelas novas.
- Provisionamento: competência e caixa somam o mesmo no ano.
- Agregação de pessoal preservada no portal do morador.

## Pontos que dependem de decisão da diretoria

Três classificações mudam o resultado dos meses em que ocorreram e não são decisão técnica:

- Recapeamento asfáltico (R$ 19.720 em 15 meses) — custeio ou investimento.
- Serviços e materiais de construção e reforma (R$ 19.234) — idem.
- Honorários de engenharia e arquitetura (R$ 67.400) — investimento quando vinculados a uma obra.

Enquanto não houver decisão, permanecem em custeio, que é o tratamento atual.
