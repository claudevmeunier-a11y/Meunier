-- 0140 | Controle de frota: veículos e máquinas da associação e seus lançamentos (abastecimento,
-- despesa, serviço, receita e leitura). Não confundir com cadastro.veiculos, que são os dos moradores.
CREATE SCHEMA IF NOT EXISTS frota;
GRANT USAGE ON SCHEMA frota TO meunier_app;

CREATE TABLE frota.veiculos (
  organizacao_id uuid NOT NULL REFERENCES plataforma.organizacoes(id),
  id             uuid NOT NULL DEFAULT gen_random_uuid(),
  nome           text NOT NULL CHECK (length(nome) BETWEEN 1 AND 80),
  modelo         text NOT NULL DEFAULT '' CHECK (length(modelo) <= 80),
  placa          text NOT NULL DEFAULT '' CHECK (length(placa) <= 10),
  medidor        text NOT NULL CHECK (medidor IN ('km', 'h')),
  criado_em      timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (organizacao_id, id),
  UNIQUE (organizacao_id, nome)
);

CREATE TABLE frota.lancamentos (
  organizacao_id   uuid NOT NULL,
  id               uuid NOT NULL DEFAULT gen_random_uuid(),
  veiculo_id       uuid NOT NULL,
  tipo             text NOT NULL CHECK (tipo IN ('abastecimento', 'despesa', 'servico', 'receita', 'leitura')),
  data             date NOT NULL,
  medicao          numeric(12,1) NOT NULL DEFAULT 0 CHECK (medicao >= 0),
  valor            numeric(14,2) NOT NULL DEFAULT 0 CHECK (valor >= 0),
  parcelas         int NOT NULL DEFAULT 1 CHECK (parcelas BETWEEN 1 AND 120),
  primeira_parcela date,
  descricao        text NOT NULL DEFAULT '',
  origem           text NOT NULL CHECK (origem IN ('drivvo', 'sistema')),
  PRIMARY KEY (organizacao_id, id),
  FOREIGN KEY (organizacao_id, veiculo_id) REFERENCES frota.veiculos (organizacao_id, id)
);
CREATE INDEX lancamentos_veiculo ON frota.lancamentos (organizacao_id, veiculo_id, data);

ALTER TABLE frota.veiculos ENABLE ROW LEVEL SECURITY;
ALTER TABLE frota.veiculos FORCE ROW LEVEL SECURITY;
CREATE POLICY isolamento ON frota.veiculos
  USING (organizacao_id = plataforma.contexto_organizacao())
  WITH CHECK (organizacao_id = plataforma.contexto_organizacao());
ALTER TABLE frota.lancamentos ENABLE ROW LEVEL SECURITY;
ALTER TABLE frota.lancamentos FORCE ROW LEVEL SECURITY;
CREATE POLICY isolamento ON frota.lancamentos
  USING (organizacao_id = plataforma.contexto_organizacao())
  WITH CHECK (organizacao_id = plataforma.contexto_organizacao());

GRANT SELECT, INSERT, UPDATE ON frota.veiculos TO meunier_app;
-- DELETE só para a reimportação substituir o que veio do Drivvo.
GRANT SELECT, INSERT, DELETE ON frota.lancamentos TO meunier_app;

INSERT INTO identidade.permissoes (codigo, modulo, descricao) VALUES
 ('frota.ver', 'cadastro_basico', 'Ver o controle de frota da associação'),
 ('frota.gerenciar', 'cadastro_basico', 'Importar e lançar dados da frota')
ON CONFLICT (codigo) DO NOTHING;

INSERT INTO identidade.papel_permissoes (organizacao_id, papel_id, permissao)
SELECT p.organizacao_id, p.id, x.permissao
  FROM identidade.papeis p
 CROSS JOIN (VALUES
   ('administrador', 'frota.ver'), ('administrador', 'frota.gerenciar'),
   ('diretoria', 'frota.ver'),
   ('gestor_sistema', 'frota.ver'), ('gestor_sistema', 'frota.gerenciar')) AS x(codigo, permissao)
 WHERE p.codigo = x.codigo
ON CONFLICT DO NOTHING;
