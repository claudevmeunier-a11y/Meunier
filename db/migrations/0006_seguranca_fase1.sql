-- 0006 | Pendências da Fase 1: reuso de TOTP, limite por IP, conflitos ao alterar papéis.

-- Último passo de TOTP aceito, para impedir reuso de código dentro da janela.
ALTER TABLE identidade.usuarios ADD COLUMN mfa_ultimo_passo bigint;

-- Registro de tentativas de login, para limite por IP.
CREATE TABLE identidade.tentativas_acesso (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  ip          inet,
  usuario_id  uuid REFERENCES identidade.usuarios(id),
  criado_em   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX tentativas_acesso_ip_tempo ON identidade.tentativas_acesso (ip, criado_em);
GRANT SELECT, INSERT, DELETE ON identidade.tentativas_acesso TO meunier_app;
GRANT USAGE ON SEQUENCE identidade.tentativas_acesso_id_seq TO meunier_app;

-- Função única que decide se a participação acumula permissões conflitantes.
CREATE FUNCTION identidade.participacao_viola(p_org uuid, p_participacao uuid) RETURNS boolean
LANGUAGE sql STABLE AS $$
  WITH perms AS (
    SELECT DISTINCT pp.permissao
      FROM identidade.participacao_papeis pr
      JOIN identidade.papel_permissoes pp
        ON pp.organizacao_id = pr.organizacao_id AND pp.papel_id = pr.papel_id
     WHERE pr.organizacao_id = p_org AND pr.participacao_id = p_participacao
  )
  SELECT EXISTS (
    SELECT 1 FROM identidade.conflitos_permissao c
     WHERE c.a IN (SELECT permissao FROM perms) AND c.b IN (SELECT permissao FROM perms)
  )
$$;

CREATE OR REPLACE FUNCTION identidade.checar_conflitos_participacao() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF identidade.participacao_viola(NEW.organizacao_id, NEW.participacao_id) THEN
    RAISE EXCEPTION 'conflito de segregação de funções: papéis incompatíveis para o mesmo participante'
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;

-- Ao acrescentar permissão a um papel já atribuído, revalida todos os participantes desse papel.
CREATE FUNCTION identidade.checar_conflitos_papel() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM identidade.participacao_papeis pr
     WHERE pr.organizacao_id = NEW.organizacao_id
       AND pr.papel_id = NEW.papel_id
       AND identidade.participacao_viola(pr.organizacao_id, pr.participacao_id)
  ) THEN
    RAISE EXCEPTION 'conflito de segregação de funções: permissão conflita com um participante deste papel'
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER papel_permissoes_conflitos
  AFTER INSERT ON identidade.papel_permissoes
  FOR EACH ROW EXECUTE FUNCTION identidade.checar_conflitos_papel();
