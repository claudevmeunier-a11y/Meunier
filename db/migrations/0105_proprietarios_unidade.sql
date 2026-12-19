-- 0105 | Proprietários da unidade (vários por unidade) e importação da lista de membros.
-- A unidade já guarda um proprietário principal (proprietario_nome/CPF). Esta tabela registra todos os
-- proprietários vindos da lista de membros, sem exigir nascimento e sexo (que são dados do morador).
-- CPF sempre cifrado no servidor (AES-256-GCM); no banco só o texto cifrado e os 2 últimos dígitos.

CREATE TABLE IF NOT EXISTS cadastro.proprietarios_unidade (
  organizacao_id  uuid NOT NULL REFERENCES plataforma.organizacoes(id),
  id              uuid NOT NULL DEFAULT gen_random_uuid(),
  unidade_id      uuid NOT NULL,
  nome            text NOT NULL CHECK (length(nome) BETWEEN 1 AND 200),
  cpf_cifrado     text NOT NULL,
  cpf_final       text NOT NULL CHECK (cpf_final ~ '^[0-9]{2}$'),
  email           text CHECK (email IS NULL OR length(email) <= 200),
  telefone        text CHECK (telefone IS NULL OR length(telefone) <= 30),
  origem          text NOT NULL DEFAULT 'importacao' CHECK (origem IN ('importacao', 'manual')),
  criado_por      uuid NOT NULL REFERENCES identidade.usuarios(id),
  criado_em       timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (organizacao_id, id),
  FOREIGN KEY (organizacao_id, unidade_id) REFERENCES cadastro.unidades(organizacao_id, id)
);

CREATE INDEX IF NOT EXISTS proprietarios_unidade_unidade ON cadastro.proprietarios_unidade (organizacao_id, unidade_id);

ALTER TABLE cadastro.proprietarios_unidade ENABLE ROW LEVEL SECURITY;
ALTER TABLE cadastro.proprietarios_unidade FORCE ROW LEVEL SECURITY;
CREATE POLICY isolamento ON cadastro.proprietarios_unidade
  USING (organizacao_id = plataforma.contexto_organizacao())
  WITH CHECK (organizacao_id = plataforma.contexto_organizacao());

GRANT SELECT, INSERT, DELETE ON cadastro.proprietarios_unidade TO meunier_app;
