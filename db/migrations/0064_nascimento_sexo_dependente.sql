-- 0064 | Data de nascimento e sexo do dependente, em tabela própria (como o morador), para as estatísticas de Informações.
-- Acesso só pelo aplicativo (meunier_app).

CREATE TABLE cadastro.dependente_dados (
  organizacao_id    uuid NOT NULL REFERENCES plataforma.organizacoes(id),
  ficha_item_id     uuid NOT NULL,
  data_nascimento   date NOT NULL CHECK (data_nascimento >= DATE '1900-01-01'),
  sexo              text NOT NULL CHECK (sexo IN ('masculino','feminino','outro','nao_informado')),
  PRIMARY KEY (organizacao_id, ficha_item_id),
  FOREIGN KEY (organizacao_id, ficha_item_id) REFERENCES cadastro.ficha_itens (organizacao_id, id)
);

ALTER TABLE cadastro.dependente_dados ENABLE ROW LEVEL SECURITY;
ALTER TABLE cadastro.dependente_dados FORCE ROW LEVEL SECURITY;
CREATE POLICY isolamento ON cadastro.dependente_dados
  USING (organizacao_id = plataforma.contexto_organizacao())
  WITH CHECK (organizacao_id = plataforma.contexto_organizacao());

GRANT SELECT, INSERT ON cadastro.dependente_dados TO meunier_app;
