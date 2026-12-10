-- 0009 | Cadastro básico de unidades e vínculos temporais de moradores.

CREATE SCHEMA IF NOT EXISTS cadastro;

-- Unidade com identificador permanente. Não é apagada: é desativada.
CREATE TABLE cadastro.unidades (
  organizacao_id  uuid NOT NULL REFERENCES plataforma.organizacoes(id),
  id              uuid NOT NULL DEFAULT gen_random_uuid(),
  identificador   text NOT NULL CHECK (length(identificador) BETWEEN 1 AND 40),
  tipo            text NOT NULL CHECK (tipo IN ('lote','casa','apartamento','sala','loja','outro')),
  agrupamento     text,            -- quadra, bloco, torre etc. (nomenclatura livre)
  numero          text,
  logradouro      text,
  complemento     text,
  criado_em       timestamptz NOT NULL DEFAULT now(),
  desativada_em   timestamptz,
  PRIMARY KEY (organizacao_id, id),
  UNIQUE (organizacao_id, identificador)
);

-- Vínculo temporal: uma pessoa é proprietária, moradora ou locatária de uma unidade por um período.
CREATE TABLE cadastro.vinculos (
  organizacao_id  uuid NOT NULL REFERENCES plataforma.organizacoes(id),
  id              uuid NOT NULL DEFAULT gen_random_uuid(),
  unidade_id      uuid NOT NULL,
  usuario_id      uuid NOT NULL REFERENCES identidade.usuarios(id),
  tipo            text NOT NULL CHECK (tipo IN ('proprietario','morador','locatario')),
  inicio          date NOT NULL DEFAULT current_date,
  fim             date,
  PRIMARY KEY (organizacao_id, id),
  FOREIGN KEY (organizacao_id, unidade_id) REFERENCES cadastro.unidades (organizacao_id, id),
  CHECK (fim IS NULL OR fim >= inicio)
);

-- Não pode haver dois vínculos ativos iguais para a mesma pessoa e unidade.
CREATE UNIQUE INDEX vinculo_ativo_unico ON cadastro.vinculos (organizacao_id, unidade_id, usuario_id, tipo)
  WHERE fim IS NULL;

ALTER TABLE cadastro.unidades ENABLE ROW LEVEL SECURITY;
ALTER TABLE cadastro.unidades FORCE ROW LEVEL SECURITY;
ALTER TABLE cadastro.vinculos ENABLE ROW LEVEL SECURITY;
ALTER TABLE cadastro.vinculos FORCE ROW LEVEL SECURITY;
CREATE POLICY isolamento ON cadastro.unidades
  USING (organizacao_id = plataforma.contexto_organizacao())
  WITH CHECK (organizacao_id = plataforma.contexto_organizacao());
CREATE POLICY isolamento ON cadastro.vinculos
  USING (organizacao_id = plataforma.contexto_organizacao())
  WITH CHECK (organizacao_id = plataforma.contexto_organizacao());

INSERT INTO identidade.permissoes (codigo, modulo, descricao) VALUES
 ('cadastro.gerenciar', 'cadastro_basico', 'Cadastrar unidades e vínculos de moradores');

INSERT INTO identidade.papel_permissoes (organizacao_id, papel_id, permissao)
SELECT p.organizacao_id, p.id, 'cadastro.gerenciar'
  FROM identidade.papeis p WHERE p.codigo = 'administrador';

GRANT USAGE ON SCHEMA cadastro TO meunier_app, meunier_plataforma;
GRANT SELECT, INSERT, UPDATE ON cadastro.unidades, cadastro.vinculos TO meunier_app;
GRANT SELECT, INSERT, UPDATE ON cadastro.unidades, cadastro.vinculos TO meunier_plataforma;
