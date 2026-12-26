-- 0136 | Processos de obra nas casas: o morador abre pelo portal e as etapas correm no sistema.
-- Fluxo: conferência (Obras) <-> pendência (morador) / parecer (Jurídico) -> aprovado ou recusado
-- -> em execução -> concluído. Documentos cifrados; documentos e histórico só recebem inclusões.

CREATE TABLE servicos.processos_obra (
  organizacao_id  uuid NOT NULL REFERENCES plataforma.organizacoes(id),
  id              uuid NOT NULL DEFAULT gen_random_uuid(),
  protocolo       text NOT NULL CHECK (protocolo ~ '^OB-[0-9]{8}-[A-Z0-9]{6}$'),
  unidade_id      uuid NOT NULL,
  unidade_identificador text NOT NULL,
  titulo          text NOT NULL CHECK (length(titulo) BETWEEN 1 AND 200),
  descricao       text NOT NULL CHECK (length(descricao) BETWEEN 1 AND 3000),
  etapa           text NOT NULL DEFAULT 'conferencia'
                  CHECK (etapa IN ('conferencia','pendencia','juridico','aprovado','recusado','execucao','concluido')),
  passou_juridico boolean NOT NULL DEFAULT false,
  criado_por      uuid NOT NULL REFERENCES identidade.usuarios(id),
  criado_em       timestamptz NOT NULL DEFAULT now(),
  atualizado_em   timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (organizacao_id, id),
  UNIQUE (organizacao_id, protocolo),
  FOREIGN KEY (organizacao_id, unidade_id) REFERENCES cadastro.unidades (organizacao_id, id)
);

CREATE TABLE servicos.processos_obra_documentos (
  organizacao_id  uuid NOT NULL,
  id              uuid NOT NULL DEFAULT gen_random_uuid(),
  processo_id     uuid NOT NULL,
  tipo            text NOT NULL CHECK (tipo IN ('projeto','art_rrt','outro')),
  nome_arquivo    text NOT NULL CHECK (length(nome_arquivo) BETWEEN 1 AND 200),
  tipo_arquivo    text NOT NULL CHECK (tipo_arquivo IN ('application/pdf','image/jpeg','image/png','image/webp')),
  tamanho         integer NOT NULL CHECK (tamanho BETWEEN 1 AND 10485760),
  dados           bytea NOT NULL,
  enviado_por     uuid NOT NULL REFERENCES identidade.usuarios(id),
  enviado_em      timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (organizacao_id, id),
  FOREIGN KEY (organizacao_id, processo_id) REFERENCES servicos.processos_obra (organizacao_id, id)
);

CREATE TABLE servicos.processos_obra_historico (
  organizacao_id  uuid NOT NULL,
  id              bigint GENERATED ALWAYS AS IDENTITY,
  processo_id     uuid NOT NULL,
  acao            text NOT NULL,
  etapa           text NOT NULL,
  mensagem        text CHECK (mensagem IS NULL OR length(mensagem) BETWEEN 1 AND 3000),
  usuario_id      uuid NOT NULL REFERENCES identidade.usuarios(id),
  criado_em       timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (organizacao_id, id),
  FOREIGN KEY (organizacao_id, processo_id) REFERENCES servicos.processos_obra (organizacao_id, id)
);

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['processos_obra','processos_obra_documentos','processos_obra_historico'] LOOP
    EXECUTE format('ALTER TABLE servicos.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE servicos.%I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY isolamento ON servicos.%I USING (organizacao_id = plataforma.contexto_organizacao()) WITH CHECK (organizacao_id = plataforma.contexto_organizacao())', t);
  END LOOP;
END $$;

GRANT SELECT, INSERT, UPDATE ON servicos.processos_obra TO meunier_app;
GRANT SELECT, INSERT ON servicos.processos_obra_documentos, servicos.processos_obra_historico TO meunier_app;

INSERT INTO identidade.permissoes (codigo, modulo, descricao) VALUES
 ('obras.solicitar', 'portal_morador', 'Abrir e acompanhar o processo de obra da própria casa'),
 ('obras.processos', 'portal_morador', 'Analisar e conduzir os processos de obra (Setor de Obras)'),
 ('obras.juridico',  'portal_morador', 'Dar parecer jurídico nos processos de obra encaminhados')
ON CONFLICT (codigo) DO NOTHING;

INSERT INTO identidade.papel_permissoes (organizacao_id, papel_id, permissao)
SELECT p.organizacao_id, p.id, x.permissao
  FROM identidade.papeis p
 CROSS JOIN (VALUES ('morador', 'obras.solicitar'), ('obras', 'obras.processos'), ('juridico', 'obras.juridico')) AS x(codigo, permissao)
 WHERE p.codigo = x.codigo
ON CONFLICT DO NOTHING;

INSERT INTO identidade.funcionalidades (codigo, titulo, descricao, icone, href, grupo, permissao, ordem) VALUES
 ('portal.obras', 'Minha obra', 'Envie o projeto e acompanhe a aprovação', 'escudo', '/portal/obras', 'Portal', 'obras.solicitar', 55);
