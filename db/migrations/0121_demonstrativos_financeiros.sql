-- 0121 | Transparência: demonstrativo financeiro mensal consolidado, exibido ao morador no botão "Financeiro".
-- Guarda só totais por conta e por categoria (como no verso do boleto). Sem lançamentos, nomes, fornecedores ou unidades.
-- O morador só recebe os meses com situação 'publicado'. Os valores entram pelo sistema, nunca pelo repositório.
CREATE TABLE servicos.demonstrativos_financeiros (
  organizacao_id uuid NOT NULL REFERENCES plataforma.organizacoes(id),
  competencia date NOT NULL CHECK (extract(day FROM competencia) = 1),
  situacao text NOT NULL DEFAULT 'rascunho' CHECK (situacao IN ('rascunho','publicado')),
  dados jsonb NOT NULL CHECK (jsonb_typeof(dados) = 'object'),
  registrado_por uuid NOT NULL REFERENCES identidade.usuarios(id),
  registrado_em timestamptz NOT NULL DEFAULT now(),
  publicado_por uuid REFERENCES identidade.usuarios(id),
  publicado_em timestamptz,
  PRIMARY KEY (organizacao_id, competencia),
  CHECK ((situacao = 'publicado') = (publicado_em IS NOT NULL AND publicado_por IS NOT NULL))
);
ALTER TABLE servicos.demonstrativos_financeiros ENABLE ROW LEVEL SECURITY;
ALTER TABLE servicos.demonstrativos_financeiros FORCE ROW LEVEL SECURITY;
CREATE POLICY isolamento ON servicos.demonstrativos_financeiros
 USING (organizacao_id = plataforma.contexto_organizacao())
 WITH CHECK (organizacao_id = plataforma.contexto_organizacao());
GRANT SELECT, INSERT, UPDATE ON servicos.demonstrativos_financeiros TO meunier_app;
