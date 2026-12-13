-- 0077 | Notificações lidas por pessoa (marcar como lida no portal).
CREATE TABLE comunicacao.notificacoes_lidas (
  organizacao_id  uuid NOT NULL REFERENCES plataforma.organizacoes(id),
  usuario_id      uuid NOT NULL REFERENCES identidade.usuarios(id),
  chave           text NOT NULL CHECK (length(chave) BETWEEN 1 AND 200),
  lida_em         timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (organizacao_id, usuario_id, chave)
);
ALTER TABLE comunicacao.notificacoes_lidas ENABLE ROW LEVEL SECURITY;
ALTER TABLE comunicacao.notificacoes_lidas FORCE ROW LEVEL SECURITY;
CREATE POLICY isolamento ON comunicacao.notificacoes_lidas
  USING (organizacao_id = plataforma.contexto_organizacao())
  WITH CHECK (organizacao_id = plataforma.contexto_organizacao());
GRANT SELECT, INSERT ON comunicacao.notificacoes_lidas TO meunier_app;
