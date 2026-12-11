-- 0020 | Histórico de alterações dos dados da unidade. Somente inclusão: nada é editado ou apagado.

CREATE TABLE cadastro.unidade_historico (
  organizacao_id  uuid NOT NULL REFERENCES plataforma.organizacoes(id),
  id              uuid NOT NULL DEFAULT gen_random_uuid(),
  unidade_id      uuid NOT NULL,
  campo           text NOT NULL CHECK (length(campo) BETWEEN 1 AND 60),
  valor_anterior  text,
  valor_novo      text,
  alterado_por    uuid NOT NULL REFERENCES identidade.usuarios(id),
  alterado_em     timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (organizacao_id, id),
  FOREIGN KEY (organizacao_id, unidade_id) REFERENCES cadastro.unidades (organizacao_id, id)
);

ALTER TABLE cadastro.unidade_historico ENABLE ROW LEVEL SECURITY;
ALTER TABLE cadastro.unidade_historico FORCE ROW LEVEL SECURITY;
CREATE POLICY isolamento ON cadastro.unidade_historico
  USING (organizacao_id = plataforma.contexto_organizacao())
  WITH CHECK (organizacao_id = plataforma.contexto_organizacao());

GRANT SELECT, INSERT ON cadastro.unidade_historico TO meunier_app, meunier_plataforma;
