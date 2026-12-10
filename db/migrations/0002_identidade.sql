-- 0002 | Identidade: usuários, sessões, MFA, papéis, permissões e participações por organização.
CREATE SCHEMA IF NOT EXISTS identidade;

-- Usuário é global (uma pessoa, uma conta). Acesso a organizações é feito por participação.
CREATE TABLE identidade.usuarios (
  id                     uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email                  text NOT NULL UNIQUE CHECK (email = lower(email) AND email LIKE '%_@_%'),
  nome                   text NOT NULL,
  senha_hash             text NOT NULL,
  mfa_segredo_cifrado    text,
  mfa_ativo              boolean NOT NULL DEFAULT false,
  tentativas_falhas      integer NOT NULL DEFAULT 0 CHECK (tentativas_falhas >= 0),
  bloqueado_ate          timestamptz,
  ativo                  boolean NOT NULL DEFAULT true,
  criado_em              timestamptz NOT NULL DEFAULT now(),
  CHECK (NOT mfa_ativo OR mfa_segredo_cifrado IS NOT NULL)
);

CREATE TABLE identidade.sessoes (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  usuario_id      uuid NOT NULL REFERENCES identidade.usuarios(id),
  token_hash      text NOT NULL UNIQUE,
  mfa_verificado  boolean NOT NULL,
  criado_em       timestamptz NOT NULL DEFAULT now(),
  expira_em       timestamptz NOT NULL,
  revogada_em     timestamptz
);

-- Catálogo global de permissões. Permissões de módulo só valem com o módulo ativo.
CREATE TABLE identidade.permissoes (
  codigo     text PRIMARY KEY CHECK (codigo ~ '^[a-z_]+(\.[a-z_]+)+$'),
  modulo     text REFERENCES plataforma.modulos(codigo),
  descricao  text NOT NULL
);

-- Pares de permissões que não podem estar com o mesmo participante (segregação de funções).
CREATE TABLE identidade.conflitos_permissao (
  a  text NOT NULL REFERENCES identidade.permissoes(codigo),
  b  text NOT NULL REFERENCES identidade.permissoes(codigo),
  PRIMARY KEY (a, b),
  CHECK (a < b)
);

CREATE TABLE identidade.papeis (
  organizacao_id  uuid NOT NULL REFERENCES plataforma.organizacoes(id),
  id              uuid NOT NULL DEFAULT gen_random_uuid(),
  codigo          text NOT NULL CHECK (codigo ~ '^[a-z][a-z0-9_]*$'),
  nome            text NOT NULL,
  PRIMARY KEY (organizacao_id, id),
  UNIQUE (organizacao_id, codigo)
);

CREATE TABLE identidade.papel_permissoes (
  organizacao_id  uuid NOT NULL,
  papel_id        uuid NOT NULL,
  permissao       text NOT NULL REFERENCES identidade.permissoes(codigo),
  PRIMARY KEY (organizacao_id, papel_id, permissao),
  FOREIGN KEY (organizacao_id, papel_id) REFERENCES identidade.papeis (organizacao_id, id)
);

CREATE TABLE identidade.participacoes (
  organizacao_id  uuid NOT NULL REFERENCES plataforma.organizacoes(id),
  id              uuid NOT NULL DEFAULT gen_random_uuid(),
  usuario_id      uuid NOT NULL REFERENCES identidade.usuarios(id),
  ativo           boolean NOT NULL DEFAULT true,
  criado_em       timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (organizacao_id, id),
  UNIQUE (organizacao_id, usuario_id)
);

CREATE TABLE identidade.participacao_papeis (
  organizacao_id   uuid NOT NULL,
  participacao_id  uuid NOT NULL,
  papel_id         uuid NOT NULL,
  PRIMARY KEY (organizacao_id, participacao_id, papel_id),
  FOREIGN KEY (organizacao_id, participacao_id) REFERENCES identidade.participacoes (organizacao_id, id),
  FOREIGN KEY (organizacao_id, papel_id) REFERENCES identidade.papeis (organizacao_id, id)
);

-- Bloqueia a combinação de papéis que gera permissões conflitantes no mesmo participante.
CREATE FUNCTION identidade.checar_conflitos_participacao() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF EXISTS (
    WITH perms AS (
      SELECT DISTINCT pp.permissao
        FROM identidade.participacao_papeis pr
        JOIN identidade.papel_permissoes pp
          ON pp.organizacao_id = pr.organizacao_id AND pp.papel_id = pr.papel_id
       WHERE pr.organizacao_id = NEW.organizacao_id AND pr.participacao_id = NEW.participacao_id
    )
    SELECT 1 FROM identidade.conflitos_permissao c
     WHERE c.a IN (SELECT permissao FROM perms) AND c.b IN (SELECT permissao FROM perms)
  ) THEN
    RAISE EXCEPTION 'conflito de segregação de funções: papéis incompatíveis para o mesmo participante'
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER participacao_papeis_conflitos
  AFTER INSERT ON identidade.participacao_papeis
  FOR EACH ROW EXECUTE FUNCTION identidade.checar_conflitos_participacao();
