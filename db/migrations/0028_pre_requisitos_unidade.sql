-- 0028 | Pré-requisitos da mudança por unidade (formulário oficial): documento de posse, interfone, limpeza do lote,
-- limpeza da rua, jardinagem e cadastro no Sentinel. Cada item tem data de realização e aceite da administração.

CREATE TABLE cadastro.pre_requisitos_unidade (
  organizacao_id  uuid NOT NULL REFERENCES plataforma.organizacoes(id),
  unidade_id      uuid NOT NULL,
  item            text NOT NULL CHECK (item IN ('documento_posse','interfone','limpeza_lote','limpeza_rua','jardinagem','sentinel')),
  realizado_em    date NOT NULL CHECK (realizado_em >= DATE '2000-01-01'),
  aceito_por      uuid NOT NULL REFERENCES identidade.usuarios(id),
  aceito_em       timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (organizacao_id, unidade_id, item),
  FOREIGN KEY (organizacao_id, unidade_id) REFERENCES cadastro.unidades (organizacao_id, id)
);

ALTER TABLE cadastro.pre_requisitos_unidade ENABLE ROW LEVEL SECURITY;
ALTER TABLE cadastro.pre_requisitos_unidade FORCE ROW LEVEL SECURITY;
CREATE POLICY isolamento ON cadastro.pre_requisitos_unidade
  USING (organizacao_id = plataforma.contexto_organizacao())
  WITH CHECK (organizacao_id = plataforma.contexto_organizacao());

GRANT SELECT, INSERT, UPDATE ON cadastro.pre_requisitos_unidade TO meunier_app;
