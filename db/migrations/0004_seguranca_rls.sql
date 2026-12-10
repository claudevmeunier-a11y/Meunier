-- 0004 | Papéis de serviço, isolamento por organização (RLS) e privilégios mínimos.

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'meunier_app') THEN
    CREATE ROLE meunier_app LOGIN NOBYPASSRLS;
  END IF;
  -- Operação de plataforma (super admin). Sem acesso a dados pessoais: ver grants abaixo.
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'meunier_plataforma') THEN
    CREATE ROLE meunier_plataforma LOGIN BYPASSRLS;
  END IF;
END $$;

-- Organização corrente da transação (definida por set_config em cada requisição).
-- Sem contexto, retorna NULL e nenhuma linha de cliente é visível (falha fechada).
CREATE FUNCTION plataforma.contexto_organizacao() RETURNS uuid
LANGUAGE sql STABLE AS $$
  SELECT NULLIF(current_setting('app.organization_id', true), '')::uuid
$$;

-- RLS nas tabelas de cliente
ALTER TABLE plataforma.licencas            ENABLE ROW LEVEL SECURITY;
ALTER TABLE plataforma.licenca_modulos     ENABLE ROW LEVEL SECURITY;
ALTER TABLE plataforma.modulos_organizacao ENABLE ROW LEVEL SECURITY;
ALTER TABLE plataforma.flags_organizacao   ENABLE ROW LEVEL SECURITY;
ALTER TABLE identidade.papeis              ENABLE ROW LEVEL SECURITY;
ALTER TABLE identidade.papel_permissoes    ENABLE ROW LEVEL SECURITY;
ALTER TABLE identidade.participacoes       ENABLE ROW LEVEL SECURITY;
ALTER TABLE identidade.participacao_papeis ENABLE ROW LEVEL SECURITY;
ALTER TABLE auditoria.eventos              ENABLE ROW LEVEL SECURITY;

ALTER TABLE plataforma.licencas            FORCE ROW LEVEL SECURITY;
ALTER TABLE plataforma.licenca_modulos     FORCE ROW LEVEL SECURITY;
ALTER TABLE plataforma.modulos_organizacao FORCE ROW LEVEL SECURITY;
ALTER TABLE plataforma.flags_organizacao   FORCE ROW LEVEL SECURITY;
ALTER TABLE identidade.papeis              FORCE ROW LEVEL SECURITY;
ALTER TABLE identidade.papel_permissoes    FORCE ROW LEVEL SECURITY;
ALTER TABLE identidade.participacoes       FORCE ROW LEVEL SECURITY;
ALTER TABLE identidade.participacao_papeis FORCE ROW LEVEL SECURITY;
ALTER TABLE auditoria.eventos              FORCE ROW LEVEL SECURITY;

CREATE POLICY isolamento ON plataforma.licencas
  USING (organizacao_id = plataforma.contexto_organizacao())
  WITH CHECK (organizacao_id = plataforma.contexto_organizacao());
CREATE POLICY isolamento ON plataforma.licenca_modulos
  USING (organizacao_id = plataforma.contexto_organizacao())
  WITH CHECK (organizacao_id = plataforma.contexto_organizacao());
CREATE POLICY isolamento ON plataforma.modulos_organizacao
  USING (organizacao_id = plataforma.contexto_organizacao())
  WITH CHECK (organizacao_id = plataforma.contexto_organizacao());
CREATE POLICY isolamento ON plataforma.flags_organizacao
  USING (organizacao_id = plataforma.contexto_organizacao())
  WITH CHECK (organizacao_id = plataforma.contexto_organizacao());
CREATE POLICY isolamento ON identidade.papeis
  USING (organizacao_id = plataforma.contexto_organizacao())
  WITH CHECK (organizacao_id = plataforma.contexto_organizacao());
CREATE POLICY isolamento ON identidade.papel_permissoes
  USING (organizacao_id = plataforma.contexto_organizacao())
  WITH CHECK (organizacao_id = plataforma.contexto_organizacao());
CREATE POLICY isolamento ON identidade.participacoes
  USING (organizacao_id = plataforma.contexto_organizacao())
  WITH CHECK (organizacao_id = plataforma.contexto_organizacao());
CREATE POLICY isolamento ON identidade.participacao_papeis
  USING (organizacao_id = plataforma.contexto_organizacao())
  WITH CHECK (organizacao_id = plataforma.contexto_organizacao());

-- Auditoria: leitura apenas da própria organização; inserção de eventos da organização
-- ou de eventos globais (ex.: login), sem alteração (bloqueada por trigger e por grants).
CREATE POLICY auditoria_leitura ON auditoria.eventos FOR SELECT
  USING (organizacao_id = plataforma.contexto_organizacao());
CREATE POLICY auditoria_insercao ON auditoria.eventos FOR INSERT
  WITH CHECK (organizacao_id IS NULL OR organizacao_id = plataforma.contexto_organizacao());

-- Privilégios do aplicativo (meunier_app): sem BYPASSRLS, sem UPDATE/DELETE na auditoria.
REVOKE ALL ON SCHEMA public FROM PUBLIC;
GRANT USAGE ON SCHEMA plataforma, identidade, auditoria TO meunier_app, meunier_plataforma;
GRANT SELECT ON ALL TABLES IN SCHEMA plataforma TO meunier_app;
GRANT SELECT ON identidade.permissoes, identidade.conflitos_permissao TO meunier_app;
GRANT SELECT, INSERT, UPDATE ON identidade.usuarios, identidade.sessoes, identidade.participacoes TO meunier_app;
GRANT SELECT, INSERT, DELETE ON identidade.participacao_papeis TO meunier_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON identidade.papeis, identidade.papel_permissoes TO meunier_app;
GRANT SELECT, INSERT ON auditoria.eventos TO meunier_app;
GRANT USAGE ON ALL SEQUENCES IN SCHEMA auditoria TO meunier_app, meunier_plataforma;

-- Privilégios de plataforma (meunier_plataforma): administra clientes, licenças e módulos.
-- Não recebe SELECT em senhas, sessões, MFA ou dados pessoais. Vê apenas id e e-mail,
-- para vincular o administrador inicial.
GRANT SELECT, INSERT, UPDATE ON ALL TABLES IN SCHEMA plataforma TO meunier_plataforma;
GRANT SELECT (id, email) ON identidade.usuarios TO meunier_plataforma;
GRANT SELECT ON identidade.permissoes, identidade.conflitos_permissao TO meunier_plataforma;
GRANT SELECT, INSERT ON identidade.papeis, identidade.papel_permissoes TO meunier_plataforma;
GRANT INSERT ON identidade.participacoes TO meunier_plataforma;
GRANT SELECT (id) ON identidade.participacoes TO meunier_plataforma;  -- apenas para RETURNING
GRANT SELECT, INSERT ON identidade.participacao_papeis TO meunier_plataforma;  -- vínculos de papel, sem dados pessoais
GRANT INSERT ON auditoria.eventos TO meunier_plataforma;
