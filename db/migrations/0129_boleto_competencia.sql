-- 0129 | O boleto de cada competência: o que a unidade recebe para pagar.
--
-- O painel sabia quanto entrou, e dividia pelas unidades cadastradas. Essa média
-- não corresponde a boleto nenhum: fica entre o que paga quem é pontual e o que
-- paga quem atrasa, e ainda é puxada pelos atrasados de meses anteriores.
--
-- Com o valor do boleto, duas coisas que o sistema não tinha saem por divisão:
-- quantas unidades pagaram (receita de uma verba ÷ o valor dela no boleto) e
-- quantas foram pontuais (desconto concedido ÷ o desconto do boleto). Conferido
-- em outubro de 2026: taxa, fundo de reserva, investimento e aporte dão as mesmas
-- 613 unidades, ao centavo, e o desconto dá 581.
--
-- Vale enquanto a taxa for igual para todas as unidades, que é como a associação
-- cobra hoje. Se um dia variar por lote, esta tabela deixa de bastar.
CREATE TABLE servicos.boleto_competencia (
  organizacao_id uuid NOT NULL REFERENCES plataforma.organizacoes(id),
  -- Primeiro dia do mês de competência.
  competencia date NOT NULL,
  -- Verbas do boleto, por unidade.
  taxa numeric(12,2) NOT NULL CHECK (taxa >= 0),
  fundo_reserva numeric(12,2) NOT NULL DEFAULT 0 CHECK (fundo_reserva >= 0),
  investimento numeric(12,2) NOT NULL DEFAULT 0 CHECK (investimento >= 0),
  -- Parcela de obra aprovada em assembleia, quando houver.
  aporte numeric(12,2) NOT NULL DEFAULT 0 CHECK (aporte >= 0),
  -- O desconto em reais, como sai impresso. Guardado em valor, e não em
  -- percentual, porque é por ele que se divide para achar os pontuais, e porque
  -- a base do percentual não é o boleto inteiro: o aporte fica de fora.
  desconto_pontualidade numeric(12,2) NOT NULL DEFAULT 0 CHECK (desconto_pontualidade >= 0),
  observacao text NOT NULL DEFAULT '',
  registrado_por uuid REFERENCES identidade.usuarios(id),
  registrado_em timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (organizacao_id, competencia)
);
ALTER TABLE servicos.boleto_competencia ENABLE ROW LEVEL SECURITY;
ALTER TABLE servicos.boleto_competencia FORCE ROW LEVEL SECURITY;
CREATE POLICY isolamento ON servicos.boleto_competencia
 USING (organizacao_id = plataforma.contexto_organizacao())
 WITH CHECK (organizacao_id = plataforma.contexto_organizacao());
GRANT SELECT, INSERT, UPDATE, DELETE ON servicos.boleto_competencia TO meunier_app;

INSERT INTO identidade.permissoes (codigo, modulo, descricao) VALUES
 ('boleto.registrar', 'financeiro', 'Registrar os valores do boleto de cada competência');

-- Quem já publica demonstrativo registra o boleto: é o mesmo documento mensal.
INSERT INTO identidade.papel_permissoes (organizacao_id, papel_id, permissao)
SELECT p.organizacao_id, p.id, 'boleto.registrar'
  FROM identidade.papeis p
 WHERE p.codigo IN ('tesouraria', 'administrador')
 ON CONFLICT DO NOTHING;
