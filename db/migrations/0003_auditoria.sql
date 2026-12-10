-- 0003 | Auditoria: trilha somente de inclusão.
CREATE SCHEMA IF NOT EXISTS auditoria;

CREATE TABLE auditoria.eventos (
  id               bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  organizacao_id   uuid REFERENCES plataforma.organizacoes(id),
  usuario_id       uuid REFERENCES identidade.usuarios(id),
  acao             text NOT NULL,
  alvo_tipo        text,
  alvo_id          text,
  dados            jsonb NOT NULL DEFAULT '{}'::jsonb,
  criado_em        timestamptz NOT NULL DEFAULT now()
);

CREATE FUNCTION auditoria.bloquear_alteracao() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'a auditoria é somente de inclusão';
END $$;

CREATE TRIGGER eventos_imutaveis
  BEFORE UPDATE OR DELETE ON auditoria.eventos
  FOR EACH ROW EXECUTE FUNCTION auditoria.bloquear_alteracao();

CREATE TRIGGER eventos_sem_truncate
  BEFORE TRUNCATE ON auditoria.eventos
  FOR EACH STATEMENT EXECUTE FUNCTION auditoria.bloquear_alteracao();
