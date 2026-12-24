-- 0124 | Contabilidade própria: plano de contas, lançamentos em partida dobrada e acesso restrito.
-- Só o diretor tesoureiro e o tesoureiro adjunto enxergam este módulo.
INSERT INTO identidade.permissoes (codigo, modulo, descricao) VALUES
 ('contabilidade.ver',     'financeiro', 'Ver a contabilidade da associação'),
 ('contabilidade.lancar',  'financeiro', 'Registrar lançamentos contábeis'),
 ('contabilidade.fechar',  'financeiro', 'Encerrar a competência contábil');

-- Quem lança não encerra a competência.
INSERT INTO identidade.conflitos_permissao (a, b) VALUES
 ('contabilidade.fechar', 'contabilidade.lancar');

CREATE TABLE servicos.contabil_contas (
  organizacao_id uuid NOT NULL REFERENCES plataforma.organizacoes(id),
  codigo text NOT NULL,
  nome text NOT NULL,
  nivel smallint NOT NULL CHECK (nivel BETWEEN 1 AND 4),
  natureza text NOT NULL CHECK (natureza IN ('devedora','credora')),
  grupo text NOT NULL CHECK (grupo IN ('ativo','passivo','patrimonio','receita','despesa')),
  aceita_lancamento boolean NOT NULL DEFAULT false,
  observacao text NOT NULL DEFAULT '',
  ativo boolean NOT NULL DEFAULT true,
  PRIMARY KEY (organizacao_id, codigo)
);
ALTER TABLE servicos.contabil_contas ENABLE ROW LEVEL SECURITY;
ALTER TABLE servicos.contabil_contas FORCE ROW LEVEL SECURITY;
CREATE POLICY isolamento ON servicos.contabil_contas
 USING (organizacao_id = plataforma.contexto_organizacao())
 WITH CHECK (organizacao_id = plataforma.contexto_organizacao());
GRANT SELECT, INSERT, UPDATE ON servicos.contabil_contas TO meunier_app;

-- Um lançamento agrupa as partidas. Débito e crédito conferidos na gravação.
CREATE TABLE servicos.contabil_lancamentos (
  organizacao_id uuid NOT NULL REFERENCES plataforma.organizacoes(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  competencia date NOT NULL,
  data date NOT NULL,
  historico text NOT NULL CHECK (length(trim(historico)) > 0),
  origem text NOT NULL CHECK (origem IN ('demonstrativo','manual','provisao','depreciacao','encerramento')),
  referencia text NOT NULL DEFAULT '',
  estornado_por uuid,
  criado_por uuid REFERENCES identidade.usuarios(id),
  criado_em timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (organizacao_id, id)
);
ALTER TABLE servicos.contabil_lancamentos ENABLE ROW LEVEL SECURITY;
ALTER TABLE servicos.contabil_lancamentos FORCE ROW LEVEL SECURITY;
CREATE POLICY isolamento ON servicos.contabil_lancamentos
 USING (organizacao_id = plataforma.contexto_organizacao())
 WITH CHECK (organizacao_id = plataforma.contexto_organizacao());
GRANT SELECT, INSERT, UPDATE ON servicos.contabil_lancamentos TO meunier_app;
CREATE INDEX contabil_lancamentos_competencia ON servicos.contabil_lancamentos (organizacao_id, competencia);
-- Um lançamento vindo do demonstrativo entra uma vez só por competência e referência.
CREATE UNIQUE INDEX contabil_lancamentos_demonstrativo
 ON servicos.contabil_lancamentos (organizacao_id, competencia, referencia)
 WHERE origem = 'demonstrativo';

CREATE TABLE servicos.contabil_partidas (
  organizacao_id uuid NOT NULL REFERENCES plataforma.organizacoes(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  lancamento_id uuid NOT NULL,
  conta text NOT NULL,
  tipo text NOT NULL CHECK (tipo IN ('debito','credito')),
  valor_centavos bigint NOT NULL CHECK (valor_centavos > 0),
  centro_custo text NOT NULL DEFAULT 'CC99',
  fonte_recurso text NOT NULL DEFAULT 'OR1',
  PRIMARY KEY (organizacao_id, id),
  FOREIGN KEY (organizacao_id, lancamento_id) REFERENCES servicos.contabil_lancamentos(organizacao_id, id) ON DELETE CASCADE,
  FOREIGN KEY (organizacao_id, conta) REFERENCES servicos.contabil_contas(organizacao_id, codigo)
);
ALTER TABLE servicos.contabil_partidas ENABLE ROW LEVEL SECURITY;
ALTER TABLE servicos.contabil_partidas FORCE ROW LEVEL SECURITY;
CREATE POLICY isolamento ON servicos.contabil_partidas
 USING (organizacao_id = plataforma.contexto_organizacao())
 WITH CHECK (organizacao_id = plataforma.contexto_organizacao());
GRANT SELECT, INSERT, UPDATE, DELETE ON servicos.contabil_partidas TO meunier_app;
CREATE INDEX contabil_partidas_conta ON servicos.contabil_partidas (organizacao_id, conta);
CREATE INDEX contabil_partidas_lancamento ON servicos.contabil_partidas (organizacao_id, lancamento_id);

-- Competência encerrada não recebe lançamento novo.
CREATE TABLE servicos.contabil_competencias (
  organizacao_id uuid NOT NULL REFERENCES plataforma.organizacoes(id),
  competencia date NOT NULL,
  situacao text NOT NULL DEFAULT 'aberta' CHECK (situacao IN ('aberta','encerrada')),
  encerrada_por uuid REFERENCES identidade.usuarios(id),
  encerrada_em timestamptz,
  PRIMARY KEY (organizacao_id, competencia)
);
ALTER TABLE servicos.contabil_competencias ENABLE ROW LEVEL SECURITY;
ALTER TABLE servicos.contabil_competencias FORCE ROW LEVEL SECURITY;
CREATE POLICY isolamento ON servicos.contabil_competencias
 USING (organizacao_id = plataforma.contexto_organizacao())
 WITH CHECK (organizacao_id = plataforma.contexto_organizacao());
GRANT SELECT, INSERT, UPDATE ON servicos.contabil_competencias TO meunier_app;
