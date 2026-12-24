-- 0128 | Movimento de caixa: o que entrou e saiu da conta, dia a dia.
-- Os demonstrativos mostram a competência (quando o fato ocorreu); este
-- movimento mostra o caixa (quando o dinheiro andou). As duas leituras
-- respondem perguntas diferentes e por isso convivem.
INSERT INTO identidade.permissoes (codigo, modulo, descricao) VALUES
 ('caixa.ver',      'financeiro', 'Ver o movimento de caixa'),
 ('caixa.importar', 'financeiro', 'Importar o movimento de caixa da administradora');

CREATE TABLE servicos.caixa_lancamentos (
  organizacao_id uuid NOT NULL REFERENCES plataforma.organizacoes(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  -- Identificação na origem: o número que a administradora dá ao lançamento.
  numero text NOT NULL DEFAULT '',
  data date NOT NULL,
  -- Conta bancária e conta contábil da administradora, como vêm no relatório.
  conta_contabil text NOT NULL DEFAULT '',
  conta_plano text NOT NULL DEFAULT '',
  -- movimento: saiu ou entrou de fato. cheque: emitido e ainda não compensado.
  -- compromisso: previsto e ainda não pago. Só o movimento mexeu no saldo.
  situacao text NOT NULL CHECK (situacao IN ('movimento','cheque','compromisso')),
  debito numeric(14,2) NOT NULL DEFAULT 0 CHECK (debito >= 0),
  credito numeric(14,2) NOT NULL DEFAULT 0 CHECK (credito >= 0),
  -- Um lançamento é entrada ou saída, nunca os dois.
  CONSTRAINT caixa_um_lado CHECK (debito = 0 OR credito = 0),
  CONSTRAINT caixa_tem_valor CHECK (debito > 0 OR credito > 0),
  historico text NOT NULL DEFAULT '',
  -- Extraídos do histórico, para casar com o documento fiscal.
  nota text NOT NULL DEFAULT '',
  parcela text NOT NULL DEFAULT '',
  importado_em timestamptz NOT NULL DEFAULT now(),
  importado_por uuid REFERENCES identidade.usuarios(id),
  PRIMARY KEY (organizacao_id, id),
  -- O mesmo lançamento não entra duas vezes numa reimportação.
  UNIQUE (organizacao_id, conta_contabil, situacao, numero, data, debito, credito)
);
ALTER TABLE servicos.caixa_lancamentos ENABLE ROW LEVEL SECURITY;
ALTER TABLE servicos.caixa_lancamentos FORCE ROW LEVEL SECURITY;
CREATE POLICY isolamento ON servicos.caixa_lancamentos
 USING (organizacao_id = plataforma.contexto_organizacao())
 WITH CHECK (organizacao_id = plataforma.contexto_organizacao());
GRANT SELECT, INSERT ON servicos.caixa_lancamentos TO meunier_app;

CREATE INDEX caixa_lancamentos_data ON servicos.caixa_lancamentos (organizacao_id, data);
CREATE INDEX caixa_lancamentos_nota ON servicos.caixa_lancamentos (organizacao_id, nota)
 WHERE nota <> '';

-- Saldo de abertura de cada conta, sem o qual o acumulado não tem de onde partir.
CREATE TABLE servicos.caixa_aberturas (
  organizacao_id uuid NOT NULL REFERENCES plataforma.organizacoes(id),
  conta_contabil text NOT NULL,
  exercicio integer NOT NULL CHECK (exercicio BETWEEN 2000 AND 2100),
  saldo numeric(14,2) NOT NULL,
  PRIMARY KEY (organizacao_id, conta_contabil, exercicio)
);
ALTER TABLE servicos.caixa_aberturas ENABLE ROW LEVEL SECURITY;
ALTER TABLE servicos.caixa_aberturas FORCE ROW LEVEL SECURITY;
CREATE POLICY isolamento ON servicos.caixa_aberturas
 USING (organizacao_id = plataforma.contexto_organizacao())
 WITH CHECK (organizacao_id = plataforma.contexto_organizacao());
GRANT SELECT, INSERT, UPDATE ON servicos.caixa_aberturas TO meunier_app;

-- A tesouraria importa e vê; o fechamento e a diretoria só veem.
INSERT INTO identidade.papel_permissoes (organizacao_id, papel_id, permissao)
SELECT p.organizacao_id, p.id, v.permissao
  FROM identidade.papeis p
 CROSS JOIN LATERAL (
   SELECT unnest(CASE p.codigo
     WHEN 'tesouraria'            THEN ARRAY['caixa.ver','caixa.importar']
     WHEN 'tesouraria_fechamento' THEN ARRAY['caixa.ver']
     WHEN 'administrador'         THEN ARRAY['caixa.ver','caixa.importar']
     WHEN 'diretoria'             THEN ARRAY['caixa.ver']
   END) AS permissao
 ) AS v
 WHERE p.codigo IN ('tesouraria', 'tesouraria_fechamento', 'administrador', 'diretoria')
 ON CONFLICT DO NOTHING;
