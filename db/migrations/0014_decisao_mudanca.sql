-- 0014 | Decisão da autorização de mudança em PDF. Cópia imutável, gerada no momento da decisão.

CREATE TABLE servicos.decisoes_mudanca (
  organizacao_id  uuid NOT NULL REFERENCES plataforma.organizacoes(id),
  id              uuid NOT NULL DEFAULT gen_random_uuid(),
  autorizacao_id  uuid NOT NULL,
  decisao         text NOT NULL CHECK (decisao IN ('aprovada','recusada')),
  protocolo       text NOT NULL,
  pdf             bytea NOT NULL CHECK (octet_length(pdf) BETWEEN 100 AND 2000000),
  decidido_por    uuid NOT NULL REFERENCES identidade.usuarios(id),
  emitido_em      timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (organizacao_id, id),
  UNIQUE (organizacao_id, autorizacao_id),
  FOREIGN KEY (organizacao_id, autorizacao_id) REFERENCES servicos.autorizacoes_mudanca (organizacao_id, id)
);

ALTER TABLE servicos.decisoes_mudanca ENABLE ROW LEVEL SECURITY;
ALTER TABLE servicos.decisoes_mudanca FORCE ROW LEVEL SECURITY;
CREATE POLICY isolamento ON servicos.decisoes_mudanca
  USING (organizacao_id = plataforma.contexto_organizacao())
  WITH CHECK (organizacao_id = plataforma.contexto_organizacao());

-- Sem UPDATE nem DELETE: a decisão emitida não muda.
GRANT SELECT, INSERT ON servicos.decisoes_mudanca TO meunier_app;
GRANT SELECT, INSERT ON servicos.decisoes_mudanca TO meunier_plataforma;
