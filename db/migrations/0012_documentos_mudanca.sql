-- 0012 | Autorização de mudança: checklist, documentos anexados e verificação da saída anterior.

ALTER TABLE servicos.autorizacoes_mudanca
  ADD COLUMN saida_anterior_validada boolean NOT NULL DEFAULT false,
  ADD COLUMN observacao text CHECK (length(observacao) <= 2000);

CREATE TABLE servicos.documentos_mudanca (
  organizacao_id  uuid NOT NULL REFERENCES plataforma.organizacoes(id),
  id              uuid NOT NULL DEFAULT gen_random_uuid(),
  autorizacao_id  uuid NOT NULL,
  tipo            text NOT NULL CHECK (tipo IN ('documento_identidade','contrato','ficha_cadastral','outro')),
  nome            text NOT NULL CHECK (length(nome) BETWEEN 1 AND 200),
  tipo_mime       text NOT NULL CHECK (tipo_mime IN ('application/pdf','image/jpeg','image/png','image/webp')),
  tamanho         integer NOT NULL CHECK (tamanho BETWEEN 1 AND 5242880),
  dados           bytea NOT NULL,
  criado_em       timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (organizacao_id, id),
  FOREIGN KEY (organizacao_id, autorizacao_id) REFERENCES servicos.autorizacoes_mudanca (organizacao_id, id)
);

ALTER TABLE servicos.documentos_mudanca ENABLE ROW LEVEL SECURITY;
ALTER TABLE servicos.documentos_mudanca FORCE ROW LEVEL SECURITY;
CREATE POLICY isolamento ON servicos.documentos_mudanca
  USING (organizacao_id = plataforma.contexto_organizacao())
  WITH CHECK (organizacao_id = plataforma.contexto_organizacao());

GRANT SELECT, INSERT ON servicos.documentos_mudanca TO meunier_app;
GRANT SELECT, INSERT ON servicos.documentos_mudanca TO meunier_plataforma;
