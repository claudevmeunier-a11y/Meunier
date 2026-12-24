-- 0127 | Documentos fiscais: notas, faturas e boletos recebidos por e-mail.
-- Guarda o que a tesouraria precisa conferir sem abrir a caixa de e-mail.
INSERT INTO identidade.permissoes (codigo, modulo, descricao) VALUES
 ('fiscal.ver',       'financeiro', 'Ver os documentos fiscais recebidos'),
 ('fiscal.registrar', 'financeiro', 'Registrar documentos fiscais');

CREATE TABLE servicos.documentos_fiscais (
  organizacao_id uuid NOT NULL REFERENCES plataforma.organizacoes(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  -- Identificação do documento, como o emitente o emitiu.
  tipo text NOT NULL CHECK (tipo IN ('nfe','nfse','fatura','boleto','recibo','outro')),
  emitente_nome text NOT NULL DEFAULT '',
  emitente_cnpj text NOT NULL DEFAULT '' CHECK (emitente_cnpj = '' OR emitente_cnpj ~ '^[0-9]{14}$'),
  numero text NOT NULL DEFAULT '',
  serie text NOT NULL DEFAULT '',
  chave_acesso text NOT NULL DEFAULT '' CHECK (chave_acesso = '' OR chave_acesso ~ '^[0-9]{44}$'),
  -- Datas e valor. Nulos quando o documento não os traz de forma legível.
  emissao date,
  vencimento date,
  valor numeric(14,2) CHECK (valor IS NULL OR valor >= 0),
  competencia date,
  -- De onde veio e como achar de novo.
  origem text NOT NULL CHECK (origem IN ('email','manual','portal')),
  origem_referencia text NOT NULL DEFAULT '',
  arquivo_nome text NOT NULL DEFAULT '',
  arquivo_sha256 text NOT NULL CHECK (arquivo_sha256 ~ '^[0-9a-f]{64}$'),
  arquivo_bytes integer CHECK (arquivo_bytes IS NULL OR arquivo_bytes >= 0),
  -- Texto extraído, para busca e conferência. O binário fica na caixa de origem.
  texto text NOT NULL DEFAULT '',
  -- Quando a leitura automática não entendeu alguma coisa.
  pendencia text NOT NULL DEFAULT '',
  criado_por uuid REFERENCES identidade.usuarios(id),
  criado_em timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (organizacao_id, id),
  -- O mesmo anexo não entra duas vezes.
  UNIQUE (organizacao_id, arquivo_sha256)
);
ALTER TABLE servicos.documentos_fiscais ENABLE ROW LEVEL SECURITY;
ALTER TABLE servicos.documentos_fiscais FORCE ROW LEVEL SECURITY;
CREATE POLICY isolamento ON servicos.documentos_fiscais
 USING (organizacao_id = plataforma.contexto_organizacao())
 WITH CHECK (organizacao_id = plataforma.contexto_organizacao());
GRANT SELECT, INSERT, UPDATE ON servicos.documentos_fiscais TO meunier_app;

CREATE INDEX documentos_fiscais_competencia
 ON servicos.documentos_fiscais (organizacao_id, competencia DESC);
CREATE INDEX documentos_fiscais_emitente
 ON servicos.documentos_fiscais (organizacao_id, emitente_cnpj);
CREATE INDEX documentos_fiscais_vencimento
 ON servicos.documentos_fiscais (organizacao_id, vencimento)
 WHERE vencimento IS NOT NULL;

-- A tesouraria registra e vê; o fechamento e a diretoria só veem. Vale para as
-- organizações que já existem; as novas recebem pelo catálogo de papéis.
INSERT INTO identidade.papel_permissoes (organizacao_id, papel_id, permissao)
SELECT p.organizacao_id, p.id, v.permissao
  FROM identidade.papeis p
 CROSS JOIN LATERAL (
   SELECT unnest(CASE p.codigo
     WHEN 'tesouraria'            THEN ARRAY['fiscal.ver','fiscal.registrar']
     WHEN 'tesouraria_fechamento' THEN ARRAY['fiscal.ver']
     WHEN 'administrador'         THEN ARRAY['fiscal.ver','fiscal.registrar']
     WHEN 'diretoria'             THEN ARRAY['fiscal.ver']
   END) AS permissao
 ) AS v
 WHERE p.codigo IN ('tesouraria', 'tesouraria_fechamento', 'administrador', 'diretoria')
 ON CONFLICT DO NOTHING;
