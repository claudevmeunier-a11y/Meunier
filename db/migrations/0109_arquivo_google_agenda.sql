-- Arquivo de migração da agenda oficial. Não gera presenças, faltas, notificações ou reservas automaticamente.
CREATE TABLE servicos.agenda_google_arquivo (
  organizacao_id uuid NOT NULL REFERENCES plataforma.organizacoes(id),
  calendar_id text NOT NULL,
  evento_id text NOT NULL,
  data date NOT NULL,
  titulo text NOT NULL,
  inicio_original text NOT NULL,
  fim_original text,
  hora_inicio time,
  hora_fim time,
  descricao text,
  local text,
  color_id text,
  origem text,
  recorrencia_id text,
  agenda text NOT NULL CHECK (agenda IN ('associacao','restaurante','food_truck','revisar')),
  categoria text CHECK (categoria IN ('salgado','doce','livre')),
  fornecedor_id uuid REFERENCES identidade.usuarios(id),
  importado_por uuid NOT NULL REFERENCES identidade.usuarios(id),
  importado_em timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (organizacao_id, calendar_id, evento_id)
);
ALTER TABLE servicos.agenda_google_arquivo ENABLE ROW LEVEL SECURITY;
ALTER TABLE servicos.agenda_google_arquivo FORCE ROW LEVEL SECURITY;
CREATE POLICY isolamento ON servicos.agenda_google_arquivo
 USING (organizacao_id = plataforma.contexto_organizacao())
 WITH CHECK (organizacao_id = plataforma.contexto_organizacao());
GRANT SELECT, INSERT, UPDATE ON servicos.agenda_google_arquivo TO meunier_app;
CREATE INDEX agenda_google_arquivo_data_idx ON servicos.agenda_google_arquivo(organizacao_id, data);
