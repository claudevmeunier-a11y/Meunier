-- 0034 | Cadastro do candidato a morador: código enviado ao e-mail antes de a conta existir.
-- Guarda só o hash do código, o prazo e as tentativas. Nunca guarda a senha.

CREATE TABLE identidade.cadastros_candidato_pendentes (
  organizacao_id  uuid NOT NULL REFERENCES plataforma.organizacoes(id),
  id              uuid NOT NULL DEFAULT gen_random_uuid(),
  email           text NOT NULL CHECK (length(email) BETWEEN 3 AND 254),
  codigo_hash     text NOT NULL,
  expira_em       timestamptz NOT NULL,
  tentativas      integer NOT NULL DEFAULT 0 CHECK (tentativas >= 0),
  criado_em       timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (organizacao_id, id)
);

ALTER TABLE identidade.cadastros_candidato_pendentes ENABLE ROW LEVEL SECURITY;
ALTER TABLE identidade.cadastros_candidato_pendentes FORCE ROW LEVEL SECURITY;
CREATE POLICY isolamento ON identidade.cadastros_candidato_pendentes
  USING (organizacao_id = plataforma.contexto_organizacao())
  WITH CHECK (organizacao_id = plataforma.contexto_organizacao());

GRANT SELECT, INSERT, UPDATE, DELETE ON identidade.cadastros_candidato_pendentes TO meunier_app;
