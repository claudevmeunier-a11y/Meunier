-- 0138 | Agenda de vistorias: locais com visita semanal e o registro de cada visita (somente inclusão).

CREATE TABLE servicos.vistorias_locais (
  organizacao_id uuid NOT NULL REFERENCES plataforma.organizacoes(id),
  unidade_id     uuid NOT NULL,
  unidade_identificador text NOT NULL,
  tipo           text NOT NULL CHECK (tipo IN ('obra','reforma','desabitada')),
  proxima_em     date NOT NULL,
  ativo          boolean NOT NULL DEFAULT true,
  criado_por     uuid NOT NULL REFERENCES identidade.usuarios(id),
  criado_em      timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (organizacao_id, unidade_id),
  FOREIGN KEY (organizacao_id, unidade_id) REFERENCES cadastro.unidades (organizacao_id, id)
);

CREATE TABLE servicos.vistorias (
  organizacao_id uuid NOT NULL,
  id             bigint GENERATED ALWAYS AS IDENTITY,
  unidade_id     uuid NOT NULL,
  data           date NOT NULL,
  resultado      text NOT NULL CHECK (resultado IN ('sem_pendencia','com_pendencia')),
  fiscalizacao_id uuid,
  usuario_id     uuid NOT NULL REFERENCES identidade.usuarios(id),
  criado_em      timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (organizacao_id, id),
  FOREIGN KEY (organizacao_id, unidade_id) REFERENCES servicos.vistorias_locais (organizacao_id, unidade_id),
  FOREIGN KEY (organizacao_id, fiscalizacao_id) REFERENCES servicos.fiscalizacoes (organizacao_id, id),
  CHECK ((resultado = 'com_pendencia') = (fiscalizacao_id IS NOT NULL))
);

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['vistorias_locais','vistorias'] LOOP
    EXECUTE format('ALTER TABLE servicos.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE servicos.%I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY isolamento ON servicos.%I USING (organizacao_id = plataforma.contexto_organizacao()) WITH CHECK (organizacao_id = plataforma.contexto_organizacao())', t);
  END LOOP;
END $$;

GRANT SELECT, INSERT, UPDATE ON servicos.vistorias_locais TO meunier_app;
GRANT SELECT, INSERT ON servicos.vistorias TO meunier_app;
