-- 0062 | Controle de veículos dos moradores, por unidade. Administração cadastra e corrige; diretoria consulta.
CREATE TABLE cadastro.veiculos (
  organizacao_id   uuid NOT NULL REFERENCES plataforma.organizacoes(id),
  id               uuid NOT NULL DEFAULT gen_random_uuid(),
  unidade_id       uuid NOT NULL,
  placa            text NOT NULL CHECK (placa ~ '^[A-Z]{3}[0-9][A-Z0-9][0-9]{2}$'),
  modelo           text NOT NULL CHECK (length(modelo) BETWEEN 1 AND 80),
  cor              text NOT NULL CHECK (length(cor) BETWEEN 1 AND 30),
  criado_por       uuid NOT NULL REFERENCES identidade.usuarios(id),
  criado_em        timestamptz NOT NULL DEFAULT now(),
  atualizado_em    timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (organizacao_id, id),
  UNIQUE (organizacao_id, placa),
  FOREIGN KEY (organizacao_id, unidade_id) REFERENCES cadastro.unidades (organizacao_id, id)
);

ALTER TABLE cadastro.veiculos ENABLE ROW LEVEL SECURITY;
ALTER TABLE cadastro.veiculos FORCE ROW LEVEL SECURITY;
CREATE POLICY isolamento ON cadastro.veiculos
  USING (organizacao_id = plataforma.contexto_organizacao())
  WITH CHECK (organizacao_id = plataforma.contexto_organizacao());

GRANT SELECT, INSERT, UPDATE ON cadastro.veiculos TO meunier_app;

INSERT INTO identidade.permissoes (codigo, modulo, descricao) VALUES
 ('veiculos.ver', 'cadastro_basico', 'Ver o controle de veículos dos moradores'),
 ('veiculos.gerenciar', 'cadastro_basico', 'Cadastrar e corrigir veículos dos moradores')
ON CONFLICT (codigo) DO NOTHING;

INSERT INTO identidade.papel_permissoes (organizacao_id, papel_id, permissao)
SELECT p.organizacao_id, p.id, x.permissao
  FROM identidade.papeis p
 CROSS JOIN (VALUES
   ('administrador', 'veiculos.ver'), ('administrador', 'veiculos.gerenciar'),
   ('diretoria', 'veiculos.ver'),
   ('gestor_sistema', 'veiculos.ver'), ('gestor_sistema', 'veiculos.gerenciar')) AS x(codigo, permissao)
 WHERE p.codigo = x.codigo
ON CONFLICT DO NOTHING;

INSERT INTO identidade.funcionalidades (codigo, titulo, descricao, icone, href, grupo, permissao, ordem)
VALUES ('admin.veiculos', 'Controle de veículos', 'Veículos dos moradores, por unidade', 'caixa', '/admin/veiculos', 'Administração', 'veiculos.ver', 170)
ON CONFLICT (codigo) DO NOTHING;
