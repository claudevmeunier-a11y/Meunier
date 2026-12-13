-- 0053 | Agenda de eventos da associação, com tipo para contar festas por ano.
-- Quem vê a agenda: agenda.ver (Administração, Restaurante, Food truck).
-- Quem cadastra eventos: agenda.criar (Administração, Restaurante). Eventos não são apagados.

CREATE TABLE servicos.eventos_associacao (
  organizacao_id  uuid NOT NULL REFERENCES plataforma.organizacoes(id),
  id              uuid NOT NULL DEFAULT gen_random_uuid(),
  titulo          text NOT NULL CHECK (length(titulo) BETWEEN 1 AND 200),
  tipo            text NOT NULL CHECK (tipo IN ('festa_natal','papai_noel','dia_criancas','halloween','festa_junina','reveillon','aniversario_associacao','outro')),
  data            date NOT NULL,
  descricao       text CHECK (descricao IS NULL OR length(descricao) <= 1000),
  criado_por      uuid NOT NULL REFERENCES identidade.usuarios(id),
  criado_em       timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (organizacao_id, id)
);

ALTER TABLE servicos.eventos_associacao ENABLE ROW LEVEL SECURITY;
ALTER TABLE servicos.eventos_associacao FORCE ROW LEVEL SECURITY;
CREATE POLICY isolamento ON servicos.eventos_associacao
  USING (organizacao_id = plataforma.contexto_organizacao())
  WITH CHECK (organizacao_id = plataforma.contexto_organizacao());

GRANT SELECT, INSERT ON servicos.eventos_associacao TO meunier_app;

INSERT INTO identidade.permissoes (codigo, modulo, descricao) VALUES
 ('agenda.ver', 'portal_morador', 'Ver a agenda de eventos da associação e dos food trucks')
ON CONFLICT (codigo) DO NOTHING;

INSERT INTO identidade.papel_permissoes (organizacao_id, papel_id, permissao)
SELECT p.organizacao_id, p.id, 'agenda.ver'
  FROM identidade.papeis p
 WHERE p.codigo IN ('administrador', 'diretoria', 'restaurante', 'food_truck')
ON CONFLICT DO NOTHING;

INSERT INTO identidade.funcionalidades (codigo, titulo, descricao, icone, href, grupo, permissao, ordem)
VALUES ('portal.eventos', 'Agenda de eventos', 'Festas e datas da associação e agenda do food truck', 'calendario', '/portal/eventos', 'Portal', 'agenda.ver', 45)
ON CONFLICT (codigo) DO NOTHING;
