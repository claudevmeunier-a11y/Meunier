-- 0044 | Contratos: cadastro e arquivo digitalizado (somente PDF, cifrado).
-- Sem renovação automática. Contratos encerrados permanecem no histórico (nenhum registro é apagado).

CREATE TABLE servicos.contratos (
  organizacao_id  uuid NOT NULL REFERENCES plataforma.organizacoes(id),
  id              uuid NOT NULL DEFAULT gen_random_uuid(),
  parte           text NOT NULL CHECK (length(parte) BETWEEN 1 AND 200),
  objeto          text NOT NULL CHECK (length(objeto) BETWEEN 1 AND 500),
  setor           text NOT NULL CHECK (length(setor) BETWEEN 1 AND 100),
  inicio          date NOT NULL,
  vencimento      date NOT NULL,
  encerrado       boolean NOT NULL DEFAULT false,
  nome_arquivo    text NOT NULL CHECK (length(nome_arquivo) BETWEEN 1 AND 200),
  tipo_mime       text NOT NULL DEFAULT 'application/pdf' CHECK (tipo_mime = 'application/pdf'),
  tamanho         integer NOT NULL CHECK (tamanho BETWEEN 1 AND 20971520),
  dados           bytea NOT NULL,
  criado_por      uuid NOT NULL REFERENCES identidade.usuarios(id),
  criado_em       timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (organizacao_id, id),
  CHECK (vencimento >= inicio)
);

ALTER TABLE servicos.contratos ENABLE ROW LEVEL SECURITY;
ALTER TABLE servicos.contratos FORCE ROW LEVEL SECURITY;
CREATE POLICY isolamento ON servicos.contratos
  USING (organizacao_id = plataforma.contexto_organizacao())
  WITH CHECK (organizacao_id = plataforma.contexto_organizacao());

INSERT INTO identidade.permissoes (codigo, modulo, descricao) VALUES
 ('contratos.ver', 'contratos', 'Ver a lista de contratos vigentes e baixar o arquivo'),
 ('contratos.gerenciar', 'contratos', 'Cadastrar contratos e anexar o arquivo digitalizado')
ON CONFLICT (codigo) DO NOTHING;

INSERT INTO identidade.papel_permissoes (organizacao_id, papel_id, permissao)
SELECT p.organizacao_id, p.id, x.permissao
  FROM identidade.papeis p
 CROSS JOIN (VALUES ('administrador', 'contratos.ver'), ('administrador', 'contratos.gerenciar'), ('diretoria', 'contratos.ver')) AS x(codigo, permissao)
 WHERE p.codigo = x.codigo
ON CONFLICT DO NOTHING;

GRANT SELECT, INSERT, UPDATE ON servicos.contratos TO meunier_app;
