-- 0015 | Redefinição de senha por link enviado por e-mail. Guarda somente o hash do token.

CREATE TABLE identidade.redefinicoes_senha (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  usuario_id  uuid NOT NULL REFERENCES identidade.usuarios(id),
  token_hash  text NOT NULL UNIQUE,
  expira_em   timestamptz NOT NULL,
  usado_em    timestamptz,
  criado_em   timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX redefinicoes_senha_usuario_idx ON identidade.redefinicoes_senha (usuario_id, criado_em);

GRANT SELECT, INSERT, UPDATE ON identidade.redefinicoes_senha TO meunier_app;
