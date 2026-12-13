-- 0066 | Aviso de aniversário: preferência da pessoa e controle de envio (uma vez por pessoa e ano).
ALTER TABLE identidade.usuarios ADD COLUMN IF NOT EXISTS avisos_aniversario boolean NOT NULL DEFAULT true;

CREATE TABLE cadastro.aniversarios_avisados (
  organizacao_id  uuid NOT NULL REFERENCES plataforma.organizacoes(id),
  ficha_item_id   uuid NOT NULL,
  ano             integer NOT NULL CHECK (ano >= 2000),
  enviado_em      timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (organizacao_id, ficha_item_id, ano),
  FOREIGN KEY (organizacao_id, ficha_item_id) REFERENCES cadastro.ficha_itens (organizacao_id, id)
);

ALTER TABLE cadastro.aniversarios_avisados ENABLE ROW LEVEL SECURITY;
ALTER TABLE cadastro.aniversarios_avisados FORCE ROW LEVEL SECURITY;
CREATE POLICY isolamento ON cadastro.aniversarios_avisados
  USING (organizacao_id = plataforma.contexto_organizacao())
  WITH CHECK (organizacao_id = plataforma.contexto_organizacao());

GRANT SELECT, INSERT ON cadastro.aniversarios_avisados TO meunier_app;
