-- 0137 | Fiscalização: orientação -> notificação de infração -> multa -> extrajudicial (ou regularizada).
-- Catálogo de infrações por organização. O histórico só recebe inclusões.

CREATE TABLE servicos.infracoes_catalogo (
  organizacao_id uuid NOT NULL REFERENCES plataforma.organizacoes(id),
  codigo       text NOT NULL CHECK (codigo ~ '^(OB|JU)-[0-9]{2}$'),
  titulo       text NOT NULL,
  dispositivo  text NOT NULL,
  providencia  text NOT NULL,
  prazo_dias   integer NOT NULL CHECK (prazo_dias >= 0),
  contagem     text NOT NULL CHECK (contagem IN ('uteis','corridos','imediato')),
  PRIMARY KEY (organizacao_id, codigo)
);

CREATE TABLE servicos.fiscalizacoes (
  organizacao_id uuid NOT NULL REFERENCES plataforma.organizacoes(id),
  id           uuid NOT NULL DEFAULT gen_random_uuid(),
  protocolo    text NOT NULL CHECK (protocolo ~ '^FS-[0-9]{8}-[A-Z0-9]{6}$'),
  unidade_id   uuid NOT NULL,
  unidade_identificador text NOT NULL,
  setor        text NOT NULL CHECK (setor IN ('obras','juridico')),
  codigo       text NOT NULL,
  titulo       text NOT NULL,
  descricao    text NOT NULL CHECK (length(descricao) BETWEEN 1 AND 3000),
  dispositivo  text NOT NULL,
  providencia  text NOT NULL,
  prazo_dias   integer NOT NULL,
  contagem     text NOT NULL CHECK (contagem IN ('uteis','corridos','imediato')),
  etapa        text NOT NULL DEFAULT 'orientacao'
               CHECK (etapa IN ('orientacao','notificada','multada','extrajudicial','regularizada')),
  constatada_em date NOT NULL,
  revisita_em  date NOT NULL,
  emitida_em   date,
  recebida_em  date,
  prazo_fim    date,
  criado_por   uuid NOT NULL REFERENCES identidade.usuarios(id),
  criado_em    timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (organizacao_id, id),
  UNIQUE (organizacao_id, protocolo),
  FOREIGN KEY (organizacao_id, unidade_id) REFERENCES cadastro.unidades (organizacao_id, id)
);

CREATE TABLE servicos.fiscalizacoes_historico (
  organizacao_id uuid NOT NULL,
  id             bigint GENERATED ALWAYS AS IDENTITY,
  fiscalizacao_id uuid NOT NULL,
  acao           text NOT NULL,
  mensagem       text,
  valor_centavos bigint,
  vencimento     date,
  anexo_nome     text,
  anexo_tipo     text,
  anexo_dados    bytea,
  usuario_id     uuid NOT NULL REFERENCES identidade.usuarios(id),
  criado_em      timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (organizacao_id, id),
  FOREIGN KEY (organizacao_id, fiscalizacao_id) REFERENCES servicos.fiscalizacoes (organizacao_id, id)
);

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['infracoes_catalogo','fiscalizacoes','fiscalizacoes_historico'] LOOP
    EXECUTE format('ALTER TABLE servicos.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE servicos.%I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY isolamento ON servicos.%I USING (organizacao_id = plataforma.contexto_organizacao()) WITH CHECK (organizacao_id = plataforma.contexto_organizacao())', t);
  END LOOP;
END $$;

GRANT SELECT, INSERT, UPDATE ON servicos.infracoes_catalogo, servicos.fiscalizacoes TO meunier_app;
GRANT SELECT, INSERT ON servicos.fiscalizacoes_historico TO meunier_app;
