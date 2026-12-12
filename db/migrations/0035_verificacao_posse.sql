-- 0035 | Verificação do documento de posse ou de aluguel pela administradora.
-- Registro somente de inclusão: cada verificação fica gravada; a última vale. Reprovação exige motivo.

CREATE TABLE servicos.verificacoes_posse (
  organizacao_id  uuid NOT NULL REFERENCES plataforma.organizacoes(id),
  id              uuid NOT NULL DEFAULT gen_random_uuid(),
  autorizacao_id  uuid NOT NULL,
  decisao         text NOT NULL CHECK (decisao IN ('aceita','reprovada')),
  motivo          text CHECK (motivo IS NULL OR length(motivo) BETWEEN 1 AND 500),
  observacao      text CHECK (observacao IS NULL OR length(observacao) <= 500),
  verificado_por  uuid NOT NULL REFERENCES identidade.usuarios(id),
  verificado_em   timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (organizacao_id, id),
  FOREIGN KEY (organizacao_id, autorizacao_id) REFERENCES servicos.autorizacoes_mudanca (organizacao_id, id),
  CHECK (decisao = 'aceita' OR motivo IS NOT NULL)
);

ALTER TABLE servicos.verificacoes_posse ENABLE ROW LEVEL SECURITY;
ALTER TABLE servicos.verificacoes_posse FORCE ROW LEVEL SECURITY;
CREATE POLICY isolamento ON servicos.verificacoes_posse
  USING (organizacao_id = plataforma.contexto_organizacao())
  WITH CHECK (organizacao_id = plataforma.contexto_organizacao());

-- Somente inclusão e leitura: sem UPDATE nem DELETE para a aplicação.
GRANT SELECT, INSERT ON servicos.verificacoes_posse TO meunier_app;
