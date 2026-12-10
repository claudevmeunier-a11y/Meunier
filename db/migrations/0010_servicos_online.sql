-- 0010 | Serviços online: comunicado de saída (morador autenticado) e autorização de mudança (público).

CREATE SCHEMA IF NOT EXISTS servicos;

-- Comunicado de saída: fica na fila até validação. A ocupação só muda após validação.
CREATE TABLE servicos.comunicados_saida (
  organizacao_id  uuid NOT NULL REFERENCES plataforma.organizacoes(id),
  id              uuid NOT NULL DEFAULT gen_random_uuid(),
  protocolo       text NOT NULL,
  usuario_id      uuid NOT NULL REFERENCES identidade.usuarios(id),
  vinculo_id      uuid NOT NULL,
  data_saida      date NOT NULL,
  estado          text NOT NULL CHECK (estado IN ('aguardando_validacao','validado','recusado')),
  criado_em       timestamptz NOT NULL DEFAULT now(),
  decidido_por    uuid REFERENCES identidade.usuarios(id),
  decidido_em     timestamptz,
  motivo_recusa   text,
  PRIMARY KEY (organizacao_id, id),
  UNIQUE (organizacao_id, protocolo),
  FOREIGN KEY (organizacao_id, vinculo_id) REFERENCES cadastro.vinculos (organizacao_id, id),
  CHECK (decidido_por IS NULL OR decidido_por <> usuario_id),
  CHECK (estado = 'aguardando_validacao' OR decidido_por IS NOT NULL)
);

-- Autorização de mudança: pedido público (futuro morador). Nunca aprovada automaticamente.
CREATE TABLE servicos.autorizacoes_mudanca (
  organizacao_id     uuid NOT NULL REFERENCES plataforma.organizacoes(id),
  id                 uuid NOT NULL DEFAULT gen_random_uuid(),
  protocolo          text NOT NULL,
  nome               text NOT NULL CHECK (length(nome) BETWEEN 2 AND 120),
  email              text NOT NULL CHECK (length(email) BETWEEN 5 AND 254),
  telefone           text,
  unidade_identificador text NOT NULL CHECK (length(unidade_identificador) BETWEEN 1 AND 40),
  data_prevista      date NOT NULL,
  estado             text NOT NULL CHECK (estado IN ('aberta','aprovada','recusada')),
  criado_em          timestamptz NOT NULL DEFAULT now(),
  decidido_por       uuid REFERENCES identidade.usuarios(id),
  decidido_em        timestamptz,
  motivo             text,
  PRIMARY KEY (organizacao_id, id),
  UNIQUE (organizacao_id, protocolo),
  CHECK (estado = 'aberta' OR decidido_por IS NOT NULL)
);

ALTER TABLE servicos.comunicados_saida ENABLE ROW LEVEL SECURITY;
ALTER TABLE servicos.comunicados_saida FORCE ROW LEVEL SECURITY;
ALTER TABLE servicos.autorizacoes_mudanca ENABLE ROW LEVEL SECURITY;
ALTER TABLE servicos.autorizacoes_mudanca FORCE ROW LEVEL SECURITY;
CREATE POLICY isolamento ON servicos.comunicados_saida
  USING (organizacao_id = plataforma.contexto_organizacao())
  WITH CHECK (organizacao_id = plataforma.contexto_organizacao());
CREATE POLICY isolamento ON servicos.autorizacoes_mudanca
  USING (organizacao_id = plataforma.contexto_organizacao())
  WITH CHECK (organizacao_id = plataforma.contexto_organizacao());

INSERT INTO identidade.permissoes (codigo, modulo, descricao) VALUES
 ('servicos.decidir', 'portal_morador', 'Validar comunicados de saída e decidir autorizações de mudança');

INSERT INTO identidade.papel_permissoes (organizacao_id, papel_id, permissao)
SELECT p.organizacao_id, p.id, 'servicos.decidir'
  FROM identidade.papeis p WHERE p.codigo = 'administrador';

GRANT USAGE ON SCHEMA servicos TO meunier_app, meunier_plataforma;
GRANT SELECT, INSERT, UPDATE ON servicos.comunicados_saida, servicos.autorizacoes_mudanca TO meunier_app;
GRANT SELECT, INSERT, UPDATE ON servicos.comunicados_saida, servicos.autorizacoes_mudanca TO meunier_plataforma;
