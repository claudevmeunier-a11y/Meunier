-- 0001 | Plataforma: organizações, módulos, planos, licenças e habilitação por organização.
CREATE SCHEMA IF NOT EXISTS plataforma;

CREATE TABLE plataforma.organizacoes (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug        text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9][a-z0-9-]{2,59}$'),
  nome        text NOT NULL CHECK (length(btrim(nome)) > 0),
  status      text NOT NULL DEFAULT 'ativa' CHECK (status IN ('ativa', 'suspensa', 'encerrada')),
  criado_em   timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE plataforma.modulos (
  codigo     text PRIMARY KEY CHECK (codigo ~ '^[a-z][a-z0-9_]*$'),
  nome       text NOT NULL,
  descricao  text NOT NULL DEFAULT ''
);

CREATE TABLE plataforma.modulo_dependencias (
  modulo      text NOT NULL REFERENCES plataforma.modulos(codigo),
  depende_de  text NOT NULL REFERENCES plataforma.modulos(codigo),
  PRIMARY KEY (modulo, depende_de),
  CHECK (modulo <> depende_de)
);

CREATE TABLE plataforma.planos (
  codigo  text PRIMARY KEY,
  nome    text NOT NULL
);

CREATE TABLE plataforma.plano_modulos (
  plano   text NOT NULL REFERENCES plataforma.planos(codigo),
  modulo  text NOT NULL REFERENCES plataforma.modulos(codigo),
  PRIMARY KEY (plano, modulo)
);

CREATE TABLE plataforma.licencas (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organizacao_id   uuid NOT NULL REFERENCES plataforma.organizacoes(id),
  tipo             text NOT NULL CHECK (tipo IN ('plano', 'especial', 'avulsa')),
  plano            text REFERENCES plataforma.planos(codigo),
  valida_de        date NOT NULL,
  valida_ate       date,
  status           text NOT NULL DEFAULT 'ativa' CHECK (status IN ('ativa', 'suspensa', 'encerrada')),
  criado_em        timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organizacao_id, id),
  CHECK (valida_ate IS NULL OR valida_ate >= valida_de),
  CHECK (tipo <> 'plano' OR plano IS NOT NULL)
);

CREATE TABLE plataforma.licenca_modulos (
  organizacao_id  uuid NOT NULL,
  licenca_id      uuid NOT NULL,
  modulo          text NOT NULL REFERENCES plataforma.modulos(codigo),
  PRIMARY KEY (licenca_id, modulo),
  FOREIGN KEY (organizacao_id, licenca_id) REFERENCES plataforma.licencas (organizacao_id, id)
);

-- Habilitação de módulo pela organização. Desativar não apaga dados: a linha é atualizada.
CREATE TABLE plataforma.modulos_organizacao (
  organizacao_id   uuid NOT NULL REFERENCES plataforma.organizacoes(id),
  modulo           text NOT NULL REFERENCES plataforma.modulos(codigo),
  habilitado       boolean NOT NULL,
  atualizado_em    timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (organizacao_id, modulo)
);

CREATE TABLE plataforma.flags_organizacao (
  organizacao_id  uuid NOT NULL REFERENCES plataforma.organizacoes(id),
  chave           text NOT NULL CHECK (chave ~ '^[a-z][a-z0-9_.]*$'),
  ativa           boolean NOT NULL,
  atualizado_em   timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (organizacao_id, chave)
);

-- Um módulo só está ativo se: a organização está ativa; o módulo e todas as suas dependências
-- estão habilitados pela organização; e cada um deles é coberto por licença vigente.
CREATE FUNCTION plataforma.modulo_ativo(p_org uuid, p_modulo text) RETURNS boolean
LANGUAGE sql STABLE AS $$
  WITH RECURSIVE necessarios(codigo) AS (
    SELECT p_modulo
    UNION
    SELECT d.depende_de FROM plataforma.modulo_dependencias d JOIN necessarios n ON d.modulo = n.codigo
  )
  SELECT EXISTS (SELECT 1 FROM plataforma.organizacoes o WHERE o.id = p_org AND o.status = 'ativa')
     AND NOT EXISTS (
       SELECT 1 FROM necessarios n
       WHERE NOT EXISTS (
               SELECT 1 FROM plataforma.modulos_organizacao mo
                WHERE mo.organizacao_id = p_org AND mo.modulo = n.codigo AND mo.habilitado)
          OR NOT EXISTS (
               SELECT 1 FROM plataforma.licencas l
                WHERE l.organizacao_id = p_org AND l.status = 'ativa'
                  AND CURRENT_DATE >= l.valida_de
                  AND (l.valida_ate IS NULL OR CURRENT_DATE <= l.valida_ate)
                  AND (EXISTS (SELECT 1 FROM plataforma.plano_modulos pm
                                WHERE pm.plano = l.plano AND pm.modulo = n.codigo)
                       OR EXISTS (SELECT 1 FROM plataforma.licenca_modulos lm
                                   WHERE lm.licenca_id = l.id AND lm.modulo = n.codigo))))
$$;
