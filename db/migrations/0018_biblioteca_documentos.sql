-- 0018 | Biblioteca de documentos: documentos com versões, aprovação em dupla e arquivos cifrados.
-- Sem prazo de retenção: nenhum registro é apagado automaticamente.

CREATE TABLE servicos.biblioteca_documentos (
  organizacao_id  uuid NOT NULL REFERENCES plataforma.organizacoes(id),
  id              uuid NOT NULL DEFAULT gen_random_uuid(),
  categoria       text NOT NULL CHECK (categoria IN (
                    'estatuto_regulamentos','assembleias','transparencia','formularios',
                    'obras_engenharia','meio_ambiente','manuais_orientacoes','memoria')),
  titulo          text NOT NULL CHECK (length(titulo) BETWEEN 1 AND 200),
  criado_por      uuid NOT NULL REFERENCES identidade.usuarios(id),
  criado_em       timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (organizacao_id, id)
);

CREATE TABLE servicos.biblioteca_versoes (
  organizacao_id  uuid NOT NULL REFERENCES plataforma.organizacoes(id),
  id              uuid NOT NULL DEFAULT gen_random_uuid(),
  documento_id    uuid NOT NULL,
  numero          integer NOT NULL CHECK (numero >= 1),
  nome_arquivo    text NOT NULL CHECK (length(nome_arquivo) BETWEEN 1 AND 200),
  tipo_mime       text NOT NULL CHECK (tipo_mime IN ('application/pdf','image/jpeg','image/png','image/webp')),
  tamanho         integer NOT NULL CHECK (tamanho BETWEEN 1 AND 20971520),
  dados           bytea NOT NULL,
  estado          text NOT NULL DEFAULT 'rascunho' CHECK (estado IN ('rascunho','publicada','arquivada')),
  enviado_por     uuid NOT NULL REFERENCES identidade.usuarios(id),
  enviado_em      timestamptz NOT NULL DEFAULT now(),
  publicado_por   uuid REFERENCES identidade.usuarios(id),
  publicado_em    timestamptz,
  PRIMARY KEY (organizacao_id, id),
  UNIQUE (organizacao_id, documento_id, numero),
  FOREIGN KEY (organizacao_id, documento_id) REFERENCES servicos.biblioteca_documentos (organizacao_id, id),
  CHECK ((estado = 'rascunho') = (publicado_por IS NULL AND publicado_em IS NULL))
);

-- No máximo uma versão publicada por documento.
CREATE UNIQUE INDEX biblioteca_uma_publicada ON servicos.biblioteca_versoes (organizacao_id, documento_id)
  WHERE estado = 'publicada';

ALTER TABLE servicos.biblioteca_documentos ENABLE ROW LEVEL SECURITY;
ALTER TABLE servicos.biblioteca_documentos FORCE ROW LEVEL SECURITY;
CREATE POLICY isolamento ON servicos.biblioteca_documentos
  USING (organizacao_id = plataforma.contexto_organizacao())
  WITH CHECK (organizacao_id = plataforma.contexto_organizacao());

ALTER TABLE servicos.biblioteca_versoes ENABLE ROW LEVEL SECURITY;
ALTER TABLE servicos.biblioteca_versoes FORCE ROW LEVEL SECURITY;
CREATE POLICY isolamento ON servicos.biblioteca_versoes
  USING (organizacao_id = plataforma.contexto_organizacao())
  WITH CHECK (organizacao_id = plataforma.contexto_organizacao());

INSERT INTO identidade.permissoes (codigo, modulo, descricao) VALUES
 ('biblioteca.ver', 'documentos', 'Ver a biblioteca de documentos e baixar versões publicadas'),
 ('biblioteca.enviar', 'documentos', 'Enviar novas versões de documentos da biblioteca'),
 ('biblioteca.publicar', 'documentos', 'Aprovar e publicar versões (quem enviou não pode publicar)');

INSERT INTO identidade.papel_permissoes (organizacao_id, papel_id, permissao)
SELECT p.organizacao_id, p.id, x.permissao
  FROM identidade.papeis p
  CROSS JOIN (VALUES ('biblioteca.ver'), ('biblioteca.enviar'), ('biblioteca.publicar')) AS x(permissao)
 WHERE p.codigo = 'administrador';

GRANT USAGE ON SCHEMA servicos TO meunier_app, meunier_plataforma;
GRANT SELECT, INSERT ON servicos.biblioteca_documentos TO meunier_app, meunier_plataforma;
GRANT SELECT, INSERT, UPDATE ON servicos.biblioteca_versoes TO meunier_app, meunier_plataforma;
