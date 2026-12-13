-- 0059 | Logomarca do sistema (enviada pelo gestor) e as duas cores extraídas dela.
CREATE TABLE servicos.marca_organizacao (
  organizacao_id   uuid PRIMARY KEY REFERENCES plataforma.organizacoes(id),
  logo             bytea NOT NULL CHECK (octet_length(logo) <= 2097152),
  logo_tipo        text NOT NULL CHECK (logo_tipo IN ('image/png','image/jpeg')),
  cor_principal    text NOT NULL CHECK (cor_principal ~ '^#[0-9a-f]{6}$'),
  cor_destaque     text NOT NULL CHECK (cor_destaque ~ '^#[0-9a-f]{6}$'),
  atualizado_por   uuid NOT NULL REFERENCES identidade.usuarios(id),
  atualizado_em    timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE servicos.marca_organizacao ENABLE ROW LEVEL SECURITY;
ALTER TABLE servicos.marca_organizacao FORCE ROW LEVEL SECURITY;
CREATE POLICY isolamento ON servicos.marca_organizacao
  USING (organizacao_id = plataforma.contexto_organizacao())
  WITH CHECK (organizacao_id = plataforma.contexto_organizacao());

GRANT SELECT, INSERT, UPDATE ON servicos.marca_organizacao TO meunier_app;
