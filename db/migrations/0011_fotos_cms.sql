-- 0011 | Fotos do site: imagens com revisão (mesma regra do CMS) e bloco de galeria.

ALTER TABLE conteudo.versoes DROP CONSTRAINT IF EXISTS versoes_chave_check;
ALTER TABLE conteudo.versoes ADD CONSTRAINT versoes_chave_check
  CHECK (chave IN ('apresentacao','contato','endereco','estrutura','servicos','galeria'));

CREATE TABLE conteudo.imagens (
  organizacao_id uuid NOT NULL REFERENCES plataforma.organizacoes(id),
  id             uuid NOT NULL DEFAULT gen_random_uuid(),
  nome           text NOT NULL CHECK (length(nome) BETWEEN 1 AND 200),
  tipo_mime      text NOT NULL CHECK (tipo_mime IN ('image/jpeg','image/png','image/webp')),
  tamanho        integer NOT NULL CHECK (tamanho BETWEEN 1 AND 3145728),
  dados          bytea NOT NULL,
  legenda        text CHECK (length(legenda) <= 300),
  estado         text NOT NULL CHECK (estado IN ('rascunho','publicada','arquivada')),
  autor_id       uuid NOT NULL REFERENCES identidade.usuarios(id),
  publicador_id  uuid REFERENCES identidade.usuarios(id),
  criado_em      timestamptz NOT NULL DEFAULT now(),
  publicado_em   timestamptz,
  PRIMARY KEY (organizacao_id, id),
  CHECK (publicador_id IS NULL OR publicador_id <> autor_id),
  CHECK (estado <> 'publicada' OR (publicador_id IS NOT NULL AND publicado_em IS NOT NULL))
);

ALTER TABLE conteudo.imagens ENABLE ROW LEVEL SECURITY;
ALTER TABLE conteudo.imagens FORCE ROW LEVEL SECURITY;
CREATE POLICY isolamento ON conteudo.imagens
  USING (organizacao_id = plataforma.contexto_organizacao())
  WITH CHECK (organizacao_id = plataforma.contexto_organizacao());

GRANT SELECT, INSERT, UPDATE ON conteudo.imagens TO meunier_app;
GRANT SELECT, INSERT, UPDATE ON conteudo.imagens TO meunier_plataforma;
