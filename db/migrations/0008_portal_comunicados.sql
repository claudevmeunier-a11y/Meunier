-- 0008 | Portal do morador: comunicados com revisão e publicação.

CREATE SCHEMA IF NOT EXISTS comunicacao;

-- Estados: rascunho -> publicado -> arquivado. Nada é apagado.
CREATE TABLE comunicacao.comunicados (
  organizacao_id uuid NOT NULL REFERENCES plataforma.organizacoes(id),
  id             uuid NOT NULL DEFAULT gen_random_uuid(),
  titulo         text NOT NULL CHECK (length(titulo) BETWEEN 1 AND 200),
  corpo          text NOT NULL CHECK (length(corpo) BETWEEN 1 AND 20000),
  estado         text NOT NULL CHECK (estado IN ('rascunho','publicado','arquivado')),
  autor_id       uuid NOT NULL REFERENCES identidade.usuarios(id),
  publicador_id  uuid REFERENCES identidade.usuarios(id),
  criado_em      timestamptz NOT NULL DEFAULT now(),
  publicado_em   timestamptz,
  PRIMARY KEY (organizacao_id, id),
  CHECK (publicador_id IS NULL OR publicador_id <> autor_id),
  CHECK (estado <> 'publicado' OR (publicador_id IS NOT NULL AND publicado_em IS NOT NULL))
);

ALTER TABLE comunicacao.comunicados ENABLE ROW LEVEL SECURITY;
ALTER TABLE comunicacao.comunicados FORCE ROW LEVEL SECURITY;
CREATE POLICY isolamento ON comunicacao.comunicados
  USING (organizacao_id = plataforma.contexto_organizacao())
  WITH CHECK (organizacao_id = plataforma.contexto_organizacao());

INSERT INTO identidade.permissoes (codigo, modulo, descricao) VALUES
 ('portal.acessar',        'portal_morador', 'Entrar no portal do morador e ler comunicados publicados'),
 ('comunicados.editar',    'portal_morador', 'Criar comunicados e enviá-los para publicação'),
 ('comunicados.publicar',  'portal_morador', 'Publicar comunicados escritos por outra pessoa');

INSERT INTO identidade.papel_permissoes (organizacao_id, papel_id, permissao)
SELECT p.organizacao_id, p.id, x.permissao
  FROM identidade.papeis p
  CROSS JOIN (VALUES ('portal.acessar'), ('comunicados.editar'), ('comunicados.publicar')) AS x(permissao)
 WHERE p.codigo = 'administrador';

GRANT USAGE ON SCHEMA comunicacao TO meunier_app, meunier_plataforma;
GRANT SELECT, INSERT, UPDATE ON comunicacao.comunicados TO meunier_app;
GRANT SELECT, INSERT, UPDATE ON comunicacao.comunicados TO meunier_plataforma;
