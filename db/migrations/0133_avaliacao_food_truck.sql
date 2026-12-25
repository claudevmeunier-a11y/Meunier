-- 0133 | Avaliação do morador sobre a visita do Food Truck.
-- Uma avaliação por morador por visita: a chave primária impede a mesma pessoa avaliar duas vezes
-- a mesma noite. A nota pertence à visita, não ao fornecedor, para a média não poder ser inflada
-- por quem nunca esteve lá. `fornecedor_id` fica gravado junto porque é por ele que a tela do Food
-- Truck consulta, e repetir o dado evita juntar com a visita em toda leitura.
-- Moderação é ocultar, nunca apagar: a Administração esconde um comentário ofensivo e fica
-- registrado quem escondeu. A nota continua contando na média; o que sai da tela é o texto.

CREATE TABLE servicos.avaliacoes_food_truck (
  organizacao_id uuid NOT NULL REFERENCES plataforma.organizacoes(id),
  visita_id      uuid NOT NULL,
  autor_id       uuid NOT NULL REFERENCES identidade.usuarios(id),
  fornecedor_id  uuid NOT NULL REFERENCES identidade.usuarios(id),
  nota           smallint NOT NULL CHECK (nota BETWEEN 1 AND 5),
  comentario     text CHECK (comentario IS NULL OR length(comentario) BETWEEN 1 AND 600),
  criado_em      timestamptz NOT NULL DEFAULT now(),
  oculto_em      timestamptz,
  oculto_por     uuid REFERENCES identidade.usuarios(id),
  PRIMARY KEY (organizacao_id, visita_id, autor_id),
  FOREIGN KEY (organizacao_id, visita_id)
    REFERENCES servicos.agendamentos_food_truck (organizacao_id, id)
);

CREATE INDEX IF NOT EXISTS avaliacoes_ft_por_fornecedor
  ON servicos.avaliacoes_food_truck (organizacao_id, fornecedor_id, criado_em DESC);

ALTER TABLE servicos.avaliacoes_food_truck ENABLE ROW LEVEL SECURITY;
ALTER TABLE servicos.avaliacoes_food_truck FORCE ROW LEVEL SECURITY;
CREATE POLICY isolamento ON servicos.avaliacoes_food_truck
  USING (organizacao_id = plataforma.contexto_organizacao())
  WITH CHECK (organizacao_id = plataforma.contexto_organizacao());

GRANT SELECT, INSERT, UPDATE ON servicos.avaliacoes_food_truck TO meunier_app;

-- Permissão do morador: avaliar a visita que ele viu acontecer.
INSERT INTO identidade.permissoes (codigo, modulo, descricao) VALUES
 ('food_truck.avaliar', 'portal_morador', 'Avaliar a visita de um Food Truck que já aconteceu')
ON CONFLICT (codigo) DO NOTHING;

INSERT INTO identidade.papel_permissoes (organizacao_id, papel_id, permissao)
SELECT p.organizacao_id, p.id, 'food_truck.avaliar'
  FROM identidade.papeis p
 WHERE p.codigo IN ('morador', 'administrador', 'gestor_sistema')
ON CONFLICT DO NOTHING;
