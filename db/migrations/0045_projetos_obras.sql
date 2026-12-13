-- 0045 | Projetos do Setor de Obras: arquivos PDF digitalizados (cifrados).
-- O Setor de Obras envia e pede exclusão com motivo; só a Diretoria confirma a exclusão.
-- Exclusão confirmada não apaga o registro: ele sai da lista e fica no histórico.

CREATE TABLE servicos.projetos_obras (
  organizacao_id     uuid NOT NULL REFERENCES plataforma.organizacoes(id),
  id                 uuid NOT NULL DEFAULT gen_random_uuid(),
  nome               text NOT NULL CHECK (length(nome) BETWEEN 1 AND 200),
  tipo               text NOT NULL CHECK (tipo IN ('arquitetonico','estrutural','eletrico','hidraulico','outro')),
  data               date NOT NULL,
  responsavel        text NOT NULL CHECK (length(responsavel) BETWEEN 1 AND 200),
  nome_arquivo       text NOT NULL CHECK (length(nome_arquivo) BETWEEN 1 AND 200),
  tamanho            integer NOT NULL CHECK (tamanho BETWEEN 1 AND 20971520),
  dados              bytea NOT NULL,
  estado             text NOT NULL DEFAULT 'ativo' CHECK (estado IN ('ativo','exclusao_pedida','excluido')),
  motivo_exclusao    text CHECK (motivo_exclusao IS NULL OR length(motivo_exclusao) BETWEEN 1 AND 500),
  exclusao_pedida_por uuid REFERENCES identidade.usuarios(id),
  exclusao_pedida_em timestamptz,
  excluido_por       uuid REFERENCES identidade.usuarios(id),
  excluido_em        timestamptz,
  criado_por         uuid NOT NULL REFERENCES identidade.usuarios(id),
  criado_em          timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (organizacao_id, id),
  CHECK ((estado = 'ativo') = (exclusao_pedida_por IS NULL AND excluido_por IS NULL)),
  CHECK ((estado = 'excluido') = (excluido_por IS NOT NULL))
);

ALTER TABLE servicos.projetos_obras ENABLE ROW LEVEL SECURITY;
ALTER TABLE servicos.projetos_obras FORCE ROW LEVEL SECURITY;
CREATE POLICY isolamento ON servicos.projetos_obras
  USING (organizacao_id = plataforma.contexto_organizacao())
  WITH CHECK (organizacao_id = plataforma.contexto_organizacao());

INSERT INTO identidade.permissoes (codigo, modulo, descricao) VALUES
 ('projetos.ver', 'documentos', 'Ver a lista de projetos e baixar o PDF'),
 ('projetos.enviar', 'documentos', 'Cadastrar projetos em PDF (Setor de Obras)'),
 ('projetos.pedir_exclusao', 'documentos', 'Pedir a exclusão de um projeto, com motivo'),
 ('projetos.excluir', 'documentos', 'Confirmar a exclusão de projetos (Diretoria)')
ON CONFLICT (codigo) DO NOTHING;

INSERT INTO identidade.papel_permissoes (organizacao_id, papel_id, permissao)
SELECT p.organizacao_id, p.id, x.permissao
  FROM identidade.papeis p
 CROSS JOIN (VALUES
   ('obras', 'projetos.ver'), ('obras', 'projetos.enviar'), ('obras', 'projetos.pedir_exclusao'),
   ('diretoria', 'projetos.ver'), ('diretoria', 'projetos.excluir'),
   ('administrador', 'projetos.ver')) AS x(codigo, permissao)
 WHERE p.codigo = x.codigo
ON CONFLICT DO NOTHING;

GRANT SELECT, INSERT, UPDATE ON servicos.projetos_obras TO meunier_app;
