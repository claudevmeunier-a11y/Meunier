-- 0058 | Regulamentos em PDF. Administração e gestor do sistema enviam (regulamentos.gerenciar); food truck lê na sua área.
CREATE TABLE servicos.regulamentos (
  organizacao_id   uuid NOT NULL REFERENCES plataforma.organizacoes(id),
  chave            text NOT NULL CHECK (chave IN ('food_truck','areas_comuns')),
  arquivo_nome     text NOT NULL CHECK (length(arquivo_nome) BETWEEN 1 AND 200),
  arquivo          bytea NOT NULL CHECK (octet_length(arquivo) <= 5242880),
  atualizado_por   uuid NOT NULL REFERENCES identidade.usuarios(id),
  atualizado_em    timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (organizacao_id, chave)
);

ALTER TABLE servicos.regulamentos ENABLE ROW LEVEL SECURITY;
ALTER TABLE servicos.regulamentos FORCE ROW LEVEL SECURITY;
CREATE POLICY isolamento ON servicos.regulamentos
  USING (organizacao_id = plataforma.contexto_organizacao())
  WITH CHECK (organizacao_id = plataforma.contexto_organizacao());

GRANT SELECT, INSERT, UPDATE ON servicos.regulamentos TO meunier_app;

INSERT INTO identidade.permissoes (codigo, modulo, descricao) VALUES
 ('regulamentos.gerenciar', 'portal_morador', 'Enviar e trocar os regulamentos em PDF (Food Truck e áreas comuns)')
ON CONFLICT (codigo) DO NOTHING;

INSERT INTO identidade.papel_permissoes (organizacao_id, papel_id, permissao)
SELECT p.organizacao_id, p.id, 'regulamentos.gerenciar'
  FROM identidade.papeis p
 WHERE p.codigo IN ('administrador', 'gestor_sistema')
ON CONFLICT DO NOTHING;
