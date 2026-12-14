-- Processo de autorização de mudança (fase 1): fonte única do andamento, pendências e histórico.
-- Não altera o fluxo público atual; apenas acrescenta o modelo de dados.

ALTER TABLE servicos.autorizacoes_mudanca ADD COLUMN IF NOT EXISTS verificacao_tipo text
  CHECK (verificacao_tipo IS NULL OR verificacao_tipo IN ('contato', 'presencial'));
ALTER TABLE servicos.autorizacoes_mudanca ADD COLUMN IF NOT EXISTS verificado_por uuid REFERENCES identidade.usuarios(id);
ALTER TABLE servicos.autorizacoes_mudanca ADD COLUMN IF NOT EXISTS verificado_em timestamptz;

-- Pendências: o processo fica na etapa que pediu a correção até ser regularizado.
CREATE TABLE IF NOT EXISTS servicos.pendencias_mudanca (
  organizacao_id  uuid NOT NULL REFERENCES plataforma.organizacoes(id),
  id              uuid NOT NULL DEFAULT gen_random_uuid(),
  autorizacao_id  uuid NOT NULL,
  setor           text NOT NULL CHECK (setor IN ('administradora','administracao','obras')),
  documento_tipo  text,
  descricao       text NOT NULL CHECK (length(descricao) BETWEEN 5 AND 1000),
  criada_por      uuid REFERENCES identidade.usuarios(id),
  criada_em       timestamptz NOT NULL DEFAULT now(),
  resolvida_em    timestamptz,
  PRIMARY KEY (organizacao_id, id),
  FOREIGN KEY (organizacao_id, autorizacao_id) REFERENCES servicos.autorizacoes_mudanca(organizacao_id, id)
);
ALTER TABLE servicos.pendencias_mudanca ENABLE ROW LEVEL SECURITY;
ALTER TABLE servicos.pendencias_mudanca FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS isolamento ON servicos.pendencias_mudanca;
CREATE POLICY isolamento ON servicos.pendencias_mudanca
  USING (organizacao_id = plataforma.contexto_organizacao())
  WITH CHECK (organizacao_id = plataforma.contexto_organizacao());
GRANT SELECT, INSERT, UPDATE ON servicos.pendencias_mudanca TO meunier_app;

-- Histórico do processo: somente inclusão (trilha). Observação pública é visível ao morador; a interna não.
CREATE TABLE IF NOT EXISTS servicos.historico_mudanca (
  organizacao_id     uuid NOT NULL REFERENCES plataforma.organizacoes(id),
  id                 uuid NOT NULL DEFAULT gen_random_uuid(),
  autorizacao_id     uuid NOT NULL,
  etapa              smallint NOT NULL CHECK (etapa BETWEEN 1 AND 6),
  setor              text NOT NULL CHECK (setor IN ('morador','sistema','administradora','administracao','obras')),
  acao               text NOT NULL,
  observacao_publica text CHECK (observacao_publica IS NULL OR length(observacao_publica) <= 1000),
  observacao_interna text CHECK (observacao_interna IS NULL OR length(observacao_interna) <= 1000),
  usuario_id         uuid REFERENCES identidade.usuarios(id),
  criado_em          timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (organizacao_id, id),
  FOREIGN KEY (organizacao_id, autorizacao_id) REFERENCES servicos.autorizacoes_mudanca(organizacao_id, id)
);
ALTER TABLE servicos.historico_mudanca ENABLE ROW LEVEL SECURITY;
ALTER TABLE servicos.historico_mudanca FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS isolamento ON servicos.historico_mudanca;
CREATE POLICY isolamento ON servicos.historico_mudanca
  USING (organizacao_id = plataforma.contexto_organizacao())
  WITH CHECK (organizacao_id = plataforma.contexto_organizacao());
GRANT SELECT, INSERT ON servicos.historico_mudanca TO meunier_app;
CREATE INDEX IF NOT EXISTS historico_mudanca_idx ON servicos.historico_mudanca (organizacao_id, autorizacao_id, criado_em);
