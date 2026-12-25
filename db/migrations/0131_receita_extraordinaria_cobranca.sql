-- 0131 | "Receitas acessórias de cobrança" passa a "Receitas extraordinárias de cobrança".
--
-- A associação chama de receita extraordinária o que entra sem ser taxa nem
-- verba de investimento, e é esse o nome em todas as telas. "Acessória" é o
-- nome do plano padrão da administradora, e sobrou nesta conta sintética — que
-- aparece no balancete. Ver os dois nomes na mesma plataforma faz o leitor
-- procurar uma diferença que não existe.
--
-- Só o rótulo muda: o código 4.1.2 e os lançamentos abaixo dele continuam os
-- mesmos.
UPDATE servicos.contabil_contas
   SET nome = 'Receitas extraordinárias de cobrança'
 WHERE codigo = '4.1.2' AND nome = 'Receitas acessórias de cobrança';
