-- 0013 | Ficha cadastral da unidade: pessoas, pets e veículos, com validação e saída (sem apagar).

CREATE TABLE cadastro.ficha_itens (
  organizacao_id      uuid NOT NULL REFERENCES plataforma.organizacoes(id),
  id                  uuid NOT NULL DEFAULT gen_random_uuid(),
  unidade_id          uuid NOT NULL,
  categoria           text NOT NULL CHECK (categoria IN ('responsavel','conjuge','dependente','morador','contato_emergencia','pet','veiculo')),
  dados               jsonb NOT NULL CHECK (jsonb_typeof(dados) = 'object'),
  estado              text NOT NULL CHECK (estado IN ('pendente','validado')),
  solicitado_por      uuid NOT NULL REFERENCES identidade.usuarios(id),
  validado_por        uuid REFERENCES identidade.usuarios(id),
  criado_em           timestamptz NOT NULL DEFAULT now(),
  validado_em         timestamptz,
  saida_solicitada_em timestamptz,
  encerrado_em        timestamptz,
  PRIMARY KEY (organizacao_id, id),
  FOREIGN KEY (organizacao_id, unidade_id) REFERENCES cadastro.unidades (organizacao_id, id),
  -- quem solicita não valida o próprio item
  CHECK (validado_por IS NULL OR validado_por <> solicitado_por),
  CHECK (estado = 'pendente' OR (validado_por IS NOT NULL AND validado_em IS NOT NULL))
);

ALTER TABLE cadastro.ficha_itens ENABLE ROW LEVEL SECURITY;
ALTER TABLE cadastro.ficha_itens FORCE ROW LEVEL SECURITY;
CREATE POLICY isolamento ON cadastro.ficha_itens
  USING (organizacao_id = plataforma.contexto_organizacao())
  WITH CHECK (organizacao_id = plataforma.contexto_organizacao());

GRANT SELECT, INSERT, UPDATE ON cadastro.ficha_itens TO meunier_app;
GRANT SELECT, INSERT, UPDATE ON cadastro.ficha_itens TO meunier_plataforma;
