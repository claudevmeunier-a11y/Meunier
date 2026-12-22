CREATE TABLE servicos.avaliacoes_agenda (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 organizacao_id uuid NOT NULL,
 usuario_id uuid NOT NULL REFERENCES identidade.usuarios(id),
 evento_id uuid,
 visita_id uuid,
 nota integer NOT NULL CHECK (nota BETWEEN 1 AND 5),
 comentario varchar(1000),
 nome_exibicao text NOT NULL,
 unidade_exibicao text NOT NULL,
 criado_em timestamptz NOT NULL DEFAULT now(),
 oculta_em timestamptz,
 oculta_por uuid REFERENCES identidade.usuarios(id),
 FOREIGN KEY (organizacao_id,evento_id) REFERENCES servicos.eventos_associacao(organizacao_id,id),
 FOREIGN KEY (organizacao_id,visita_id) REFERENCES servicos.agendamentos_food_truck(organizacao_id,id),
 CHECK ((evento_id IS NOT NULL) <> (visita_id IS NOT NULL))
);
CREATE UNIQUE INDEX avaliacoes_agenda_evento_unico ON servicos.avaliacoes_agenda(organizacao_id,usuario_id,evento_id) WHERE evento_id IS NOT NULL;
CREATE UNIQUE INDEX avaliacoes_agenda_visita_unica ON servicos.avaliacoes_agenda(organizacao_id,usuario_id,visita_id) WHERE visita_id IS NOT NULL;
ALTER TABLE servicos.avaliacoes_agenda ENABLE ROW LEVEL SECURITY;
ALTER TABLE servicos.avaliacoes_agenda FORCE ROW LEVEL SECURITY;
CREATE POLICY isolamento ON servicos.avaliacoes_agenda USING (organizacao_id=plataforma.contexto_organizacao()) WITH CHECK (organizacao_id=plataforma.contexto_organizacao());
GRANT SELECT,INSERT,UPDATE ON servicos.avaliacoes_agenda TO meunier_app;
