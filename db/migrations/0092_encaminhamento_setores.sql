-- 0092 | Encaminhamento da autorização de mudança entre setores: Administradora externa → Administração → Setor de Obras.
-- Registro sem bloqueio: cada setor dá o parecer e encaminha. A aprovação final continua com o Setor de Obras (regra inalterada).

ALTER TABLE servicos.autorizacoes_mudanca
  ADD COLUMN IF NOT EXISTS setor_atual text NOT NULL DEFAULT 'administradora';
ALTER TABLE servicos.autorizacoes_mudanca DROP CONSTRAINT IF EXISTS autorizacoes_mudanca_setor_atual_check;
ALTER TABLE servicos.autorizacoes_mudanca ADD CONSTRAINT autorizacoes_mudanca_setor_atual_check
  CHECK (setor_atual IN ('administradora','administracao','obras'));

-- Pareceres: somente inclusão (trilha). O último parecer de cada setor é o que vale.
CREATE TABLE IF NOT EXISTS servicos.pareceres_mudanca (
  organizacao_id  uuid NOT NULL REFERENCES plataforma.organizacoes(id),
  id              uuid NOT NULL DEFAULT gen_random_uuid(),
  autorizacao_id  uuid NOT NULL,
  setor           text NOT NULL CHECK (setor IN ('administradora','administracao','obras')),
  resultado       text NOT NULL CHECK (resultado IN ('conferido','pendencia')),
  observacao      text CHECK (observacao IS NULL OR length(observacao) <= 1000),
  usuario_id      uuid NOT NULL REFERENCES identidade.usuarios(id),
  criado_em       timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (organizacao_id, id),
  FOREIGN KEY (organizacao_id, autorizacao_id) REFERENCES servicos.autorizacoes_mudanca (organizacao_id, id),
  CHECK (resultado = 'conferido' OR observacao IS NOT NULL)
);
ALTER TABLE servicos.pareceres_mudanca ENABLE ROW LEVEL SECURITY;
ALTER TABLE servicos.pareceres_mudanca FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS isolamento ON servicos.pareceres_mudanca;
CREATE POLICY isolamento ON servicos.pareceres_mudanca
  USING (organizacao_id = plataforma.contexto_organizacao())
  WITH CHECK (organizacao_id = plataforma.contexto_organizacao());
GRANT SELECT, INSERT ON servicos.pareceres_mudanca TO meunier_app;
CREATE INDEX IF NOT EXISTS pareceres_mudanca_idx ON servicos.pareceres_mudanca (organizacao_id, autorizacao_id, criado_em);
