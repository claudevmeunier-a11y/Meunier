-- 0123 | Reclassificação financeira (fase 1): tabelas de referência do plano de contas proposto.
-- A contabilidade (Siscar) mantém o plano dela. O sistema traduz na importação, pelo de-para.
-- Só estrutura e referência: nenhum valor da Associação entra pelo repositório.
CREATE TABLE servicos.plano_contas (
  organizacao_id uuid NOT NULL REFERENCES plataforma.organizacoes(id),
  codigo text NOT NULL,
  nome text NOT NULL,
  bloco text NOT NULL CHECK (bloco IN ('custeio','investimento','financiamento','passagem','receita','transferencia')),
  agrupamento text NOT NULL,
  observacao text NOT NULL DEFAULT '',
  ativo boolean NOT NULL DEFAULT true,
  PRIMARY KEY (organizacao_id, codigo)
);
ALTER TABLE servicos.plano_contas ENABLE ROW LEVEL SECURITY;
ALTER TABLE servicos.plano_contas FORCE ROW LEVEL SECURITY;
CREATE POLICY isolamento ON servicos.plano_contas
 USING (organizacao_id = plataforma.contexto_organizacao())
 WITH CHECK (organizacao_id = plataforma.contexto_organizacao());
GRANT SELECT, INSERT, UPDATE ON servicos.plano_contas TO meunier_app;

CREATE TABLE servicos.centros_custo (
  organizacao_id uuid NOT NULL REFERENCES plataforma.organizacoes(id),
  codigo text NOT NULL,
  nome text NOT NULL,
  descricao text NOT NULL DEFAULT '',
  ativo boolean NOT NULL DEFAULT true,
  PRIMARY KEY (organizacao_id, codigo)
);
ALTER TABLE servicos.centros_custo ENABLE ROW LEVEL SECURITY;
ALTER TABLE servicos.centros_custo FORCE ROW LEVEL SECURITY;
CREATE POLICY isolamento ON servicos.centros_custo
 USING (organizacao_id = plataforma.contexto_organizacao())
 WITH CHECK (organizacao_id = plataforma.contexto_organizacao());
GRANT SELECT, INSERT, UPDATE ON servicos.centros_custo TO meunier_app;

CREATE TABLE servicos.origens_recurso (
  organizacao_id uuid NOT NULL REFERENCES plataforma.organizacoes(id),
  codigo text NOT NULL,
  nome text NOT NULL,
  finalidade text NOT NULL DEFAULT '',
  regra text NOT NULL DEFAULT '',
  PRIMARY KEY (organizacao_id, codigo)
);
ALTER TABLE servicos.origens_recurso ENABLE ROW LEVEL SECURITY;
ALTER TABLE servicos.origens_recurso FORCE ROW LEVEL SECURITY;
CREATE POLICY isolamento ON servicos.origens_recurso
 USING (organizacao_id = plataforma.contexto_organizacao())
 WITH CHECK (organizacao_id = plataforma.contexto_organizacao());
GRANT SELECT, INSERT, UPDATE ON servicos.origens_recurso TO meunier_app;

-- O de-para traduz o nome da conta como vem no relatório da contabilidade.
CREATE TABLE servicos.de_para_contas (
  organizacao_id uuid NOT NULL REFERENCES plataforma.organizacoes(id),
  conta_origem text NOT NULL,
  codigo_destino text NOT NULL,
  centro_custo_padrao text NOT NULL,
  observacao text NOT NULL DEFAULT '',
  definido_por uuid REFERENCES identidade.usuarios(id),
  definido_em timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (organizacao_id, conta_origem),
  FOREIGN KEY (organizacao_id, codigo_destino) REFERENCES servicos.plano_contas(organizacao_id, codigo),
  FOREIGN KEY (organizacao_id, centro_custo_padrao) REFERENCES servicos.centros_custo(organizacao_id, codigo)
);
ALTER TABLE servicos.de_para_contas ENABLE ROW LEVEL SECURITY;
ALTER TABLE servicos.de_para_contas FORCE ROW LEVEL SECURITY;
CREATE POLICY isolamento ON servicos.de_para_contas
 USING (organizacao_id = plataforma.contexto_organizacao())
 WITH CHECK (organizacao_id = plataforma.contexto_organizacao());
GRANT SELECT, INSERT, UPDATE, DELETE ON servicos.de_para_contas TO meunier_app;

-- Despesas anuais provisionadas: cálculo gerencial, não altera o caixa.
CREATE TABLE servicos.despesas_anuais (
  organizacao_id uuid NOT NULL REFERENCES plataforma.organizacoes(id),
  codigo_conta text NOT NULL,
  exercicio integer NOT NULL CHECK (exercicio BETWEEN 2020 AND 2100),
  valor_anual_centavos bigint NOT NULL CHECK (valor_anual_centavos >= 0),
  definido_por uuid REFERENCES identidade.usuarios(id),
  definido_em timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (organizacao_id, codigo_conta, exercicio),
  FOREIGN KEY (organizacao_id, codigo_conta) REFERENCES servicos.plano_contas(organizacao_id, codigo)
);
ALTER TABLE servicos.despesas_anuais ENABLE ROW LEVEL SECURITY;
ALTER TABLE servicos.despesas_anuais FORCE ROW LEVEL SECURITY;
CREATE POLICY isolamento ON servicos.despesas_anuais
 USING (organizacao_id = plataforma.contexto_organizacao())
 WITH CHECK (organizacao_id = plataforma.contexto_organizacao());
GRANT SELECT, INSERT, UPDATE, DELETE ON servicos.despesas_anuais TO meunier_app;
