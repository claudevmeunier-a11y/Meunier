-- 0022 | Ciclo de ocupação da unidade: abre com o responsável (ou inquilino) aceito e fecha com o comunicado de saída dele.
-- Itens da ficha (morador, responsável, inquilino, dependente) ficam ligados ao ciclo. Histórico nunca é apagado.

CREATE TABLE cadastro.ciclos_ocupacao (
  organizacao_id  uuid NOT NULL REFERENCES plataforma.organizacoes(id),
  id              uuid NOT NULL DEFAULT gen_random_uuid(),
  unidade_id      uuid NOT NULL,
  aberto_em       timestamptz NOT NULL DEFAULT now(),
  encerrado_em    timestamptz,
  PRIMARY KEY (organizacao_id, id),
  FOREIGN KEY (organizacao_id, unidade_id) REFERENCES cadastro.unidades (organizacao_id, id)
);

CREATE UNIQUE INDEX ciclo_aberto_unico ON cadastro.ciclos_ocupacao (organizacao_id, unidade_id) WHERE encerrado_em IS NULL;

ALTER TABLE cadastro.ciclos_ocupacao ENABLE ROW LEVEL SECURITY;
ALTER TABLE cadastro.ciclos_ocupacao FORCE ROW LEVEL SECURITY;
CREATE POLICY isolamento ON cadastro.ciclos_ocupacao
  USING (organizacao_id = plataforma.contexto_organizacao())
  WITH CHECK (organizacao_id = plataforma.contexto_organizacao());

GRANT SELECT, INSERT, UPDATE ON cadastro.ciclos_ocupacao TO meunier_app, meunier_plataforma;

ALTER TABLE cadastro.ficha_itens ADD COLUMN ciclo_id uuid;
ALTER TABLE cadastro.ficha_itens ADD CONSTRAINT ficha_itens_ciclo_fk
  FOREIGN KEY (organizacao_id, ciclo_id) REFERENCES cadastro.ciclos_ocupacao (organizacao_id, id);
