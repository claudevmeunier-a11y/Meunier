-- 0019 | Unidades: empreendimento e situação; documentos por unidade separados por setor
-- (administrativo, obras e jurídico), cada setor com a sua permissão. Nada é apagado automaticamente.

ALTER TABLE cadastro.unidades
  ADD COLUMN empreendimento text CHECK (length(empreendimento) <= 100),
  ADD COLUMN situacao text CHECK (length(situacao) <= 60);

CREATE TABLE cadastro.documentos_unidade (
  organizacao_id  uuid NOT NULL REFERENCES plataforma.organizacoes(id),
  id              uuid NOT NULL DEFAULT gen_random_uuid(),
  unidade_id      uuid NOT NULL,
  setor           text NOT NULL CHECK (setor IN ('administrativo','obras','juridico')),
  nome_arquivo    text NOT NULL CHECK (length(nome_arquivo) BETWEEN 1 AND 200),
  tipo_mime       text NOT NULL CHECK (tipo_mime IN ('application/pdf','image/jpeg','image/png','image/webp')),
  tamanho         integer NOT NULL CHECK (tamanho BETWEEN 1 AND 20971520),
  dados           bytea NOT NULL,
  enviado_por     uuid NOT NULL REFERENCES identidade.usuarios(id),
  enviado_em      timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (organizacao_id, id),
  FOREIGN KEY (organizacao_id, unidade_id) REFERENCES cadastro.unidades (organizacao_id, id)
);

ALTER TABLE cadastro.documentos_unidade ENABLE ROW LEVEL SECURITY;
ALTER TABLE cadastro.documentos_unidade FORCE ROW LEVEL SECURITY;
CREATE POLICY isolamento ON cadastro.documentos_unidade
  USING (organizacao_id = plataforma.contexto_organizacao())
  WITH CHECK (organizacao_id = plataforma.contexto_organizacao());

INSERT INTO identidade.permissoes (codigo, modulo, descricao) VALUES
 ('documentos_unidade.administrativo', 'cadastro_basico', 'Ver e anexar documentos administrativos das unidades'),
 ('documentos_unidade.obras', 'cadastro_basico', 'Ver e anexar documentos de obras das unidades'),
 ('documentos_unidade.juridico', 'cadastro_basico', 'Ver e anexar documentos jurídicos das unidades');

INSERT INTO identidade.papel_permissoes (organizacao_id, papel_id, permissao)
SELECT p.organizacao_id, p.id, x.permissao
  FROM identidade.papeis p
  CROSS JOIN (VALUES ('documentos_unidade.administrativo'), ('documentos_unidade.obras'), ('documentos_unidade.juridico')) AS x(permissao)
 WHERE p.codigo = 'administrador';

GRANT SELECT, INSERT ON cadastro.documentos_unidade TO meunier_app, meunier_plataforma;
