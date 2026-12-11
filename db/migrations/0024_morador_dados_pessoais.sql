-- 0024 | Dados pessoais sensíveis do cadastro de morador: CPF (cifrado), data de nascimento e sexo.
-- Acesso só pelo aplicativo (meunier_app). A plataforma não lê estes dados.
-- Na tela, o CPF aparece só mascarado, com os 2 últimos dígitos (cpf_final).

CREATE TABLE cadastro.morador_dados (
  organizacao_id    uuid NOT NULL REFERENCES plataforma.organizacoes(id),
  ficha_item_id     uuid NOT NULL,
  cpf_cifrado       text NOT NULL,
  cpf_final         text NOT NULL CHECK (cpf_final ~ '^[0-9]{2}$'),
  data_nascimento   date NOT NULL CHECK (data_nascimento >= DATE '1900-01-01'),
  sexo              text NOT NULL CHECK (sexo IN ('masculino','feminino','outro','nao_informado')),
  PRIMARY KEY (organizacao_id, ficha_item_id),
  FOREIGN KEY (organizacao_id, ficha_item_id) REFERENCES cadastro.ficha_itens (organizacao_id, id)
);

ALTER TABLE cadastro.morador_dados ENABLE ROW LEVEL SECURITY;
ALTER TABLE cadastro.morador_dados FORCE ROW LEVEL SECURITY;
CREATE POLICY isolamento ON cadastro.morador_dados
  USING (organizacao_id = plataforma.contexto_organizacao())
  WITH CHECK (organizacao_id = plataforma.contexto_organizacao());

GRANT SELECT, INSERT ON cadastro.morador_dados TO meunier_app;
