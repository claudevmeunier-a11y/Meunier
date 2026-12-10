-- 0007 | CMS do site público: versões de conteúdo com revisão, publicação e histórico.

CREATE SCHEMA IF NOT EXISTS conteudo;

-- Cada linha é uma versão de um bloco de conteúdo (ex.: 'contato').
-- Estados: rascunho -> em_revisao -> publicada; versões antigas viram arquivada e são mantidas.
CREATE TABLE conteudo.versoes (
  organizacao_id uuid NOT NULL REFERENCES plataforma.organizacoes(id),
  id             uuid NOT NULL DEFAULT gen_random_uuid(),
  chave          text NOT NULL CHECK (chave IN ('apresentacao','contato','endereco','estrutura','servicos')),
  dados          jsonb NOT NULL CHECK (jsonb_typeof(dados) = 'object'),
  estado         text NOT NULL CHECK (estado IN ('rascunho','em_revisao','publicada','arquivada')),
  autor_id       uuid NOT NULL REFERENCES identidade.usuarios(id),
  revisor_id     uuid REFERENCES identidade.usuarios(id),
  criado_em      timestamptz NOT NULL DEFAULT now(),
  publicado_em   timestamptz,
  PRIMARY KEY (organizacao_id, id),
  -- Quem escreve não pode publicar a própria versão.
  CHECK (revisor_id IS NULL OR revisor_id <> autor_id),
  CHECK (estado <> 'publicada' OR (revisor_id IS NOT NULL AND publicado_em IS NOT NULL))
);

-- No máximo um rascunho ou revisão aberta por bloco.
CREATE UNIQUE INDEX versao_aberta_unica ON conteudo.versoes (organizacao_id, chave)
  WHERE estado IN ('rascunho','em_revisao');
-- No máximo uma versão publicada por bloco.
CREATE UNIQUE INDEX versao_publicada_unica ON conteudo.versoes (organizacao_id, chave)
  WHERE estado = 'publicada';

ALTER TABLE conteudo.versoes ENABLE ROW LEVEL SECURITY;
ALTER TABLE conteudo.versoes FORCE ROW LEVEL SECURITY;
CREATE POLICY isolamento ON conteudo.versoes
  USING (organizacao_id = plataforma.contexto_organizacao())
  WITH CHECK (organizacao_id = plataforma.contexto_organizacao());

-- Permissões do CMS (módulo site_publico).
INSERT INTO identidade.permissoes (codigo, modulo, descricao) VALUES
 ('conteudo.ver',      'site_publico', 'Ver rascunhos e histórico do conteúdo do site'),
 ('conteudo.editar',   'site_publico', 'Criar e alterar rascunhos e enviar para revisão'),
 ('conteudo.publicar', 'site_publico', 'Revisar e publicar conteúdo no site');

-- Administrador recebe as três permissões do CMS.
INSERT INTO identidade.papel_permissoes (organizacao_id, papel_id, permissao)
SELECT p.organizacao_id, p.id, x.permissao
  FROM identidade.papeis p
  CROSS JOIN (VALUES ('conteudo.ver'), ('conteudo.editar'), ('conteudo.publicar')) AS x(permissao)
 WHERE p.codigo = 'administrador';

GRANT USAGE ON SCHEMA conteudo TO meunier_app, meunier_plataforma;
GRANT SELECT, INSERT, UPDATE ON conteudo.versoes TO meunier_app;
-- Sem DELETE: o histórico não é apagado pela aplicação.
GRANT SELECT, INSERT, UPDATE ON conteudo.versoes TO meunier_plataforma;
