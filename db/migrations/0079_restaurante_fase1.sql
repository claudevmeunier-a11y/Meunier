-- 0079 | Restaurante, fase 1: cadastro do restaurante e eventos como rascunho.
-- Sem aprovação administrativa nesta fase. Publicação na agenda fica para a fase 2.
-- Permissão: restaurante.gerenciar (perfil "Restaurante").

INSERT INTO identidade.permissoes (codigo, modulo, descricao) VALUES
 ('restaurante.gerenciar', 'portal_morador', 'Gerenciar cadastro e eventos do restaurante')
ON CONFLICT (codigo) DO NOTHING;

INSERT INTO identidade.papeis (organizacao_id, codigo, nome)
SELECT o.id, 'restaurante', 'Restaurante' FROM plataforma.organizacoes o
ON CONFLICT (organizacao_id, codigo) DO NOTHING;

INSERT INTO identidade.papel_permissoes (organizacao_id, papel_id, permissao)
SELECT p.organizacao_id, p.id, 'restaurante.gerenciar'
  FROM identidade.papeis p
 WHERE p.codigo = 'restaurante'
ON CONFLICT DO NOTHING;

CREATE TABLE servicos.fichas_restaurante (
  organizacao_id      uuid NOT NULL REFERENCES plataforma.organizacoes(id),
  usuario_id          uuid NOT NULL REFERENCES identidade.usuarios(id),
  nome_fantasia       text NOT NULL CHECK (length(nome_fantasia) BETWEEN 1 AND 200),
  razao_social        text NOT NULL CHECK (length(razao_social) BETWEEN 1 AND 200),
  cnpj                text NOT NULL CHECK (cnpj ~ '^[0-9]{14}$'),
  responsavel_nome    text NOT NULL CHECK (length(responsavel_nome) BETWEEN 1 AND 200),
  telefone            text CHECK (telefone IS NULL OR telefone ~ '^[0-9]{10,15}$'),
  whatsapp            text NOT NULL CHECK (whatsapp ~ '^[0-9]{10,15}$'),
  email               text CHECK (email IS NULL OR length(email) <= 200),
  horario_funcionamento text CHECK (horario_funcionamento IS NULL OR length(horario_funcionamento) <= 300),
  atualizado_em       timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (organizacao_id, usuario_id)
);

CREATE TABLE servicos.eventos_restaurante (
  organizacao_id  uuid NOT NULL REFERENCES plataforma.organizacoes(id),
  id              uuid NOT NULL DEFAULT gen_random_uuid(),
  usuario_id      uuid NOT NULL REFERENCES identidade.usuarios(id),
  titulo          text NOT NULL CHECK (length(titulo) BETWEEN 1 AND 200),
  categoria       text NOT NULL CHECK (categoria IN ('musica_ao_vivo','almoco_especial','jantar_tematico','happy_hour','evento_gastronomico','data_comemorativa','outros')),
  descricao       text CHECK (descricao IS NULL OR length(descricao) <= 1000),
  data            date NOT NULL,
  hora_inicio     time NOT NULL,
  hora_fim        time NOT NULL,
  local_evento    text CHECK (local_evento IS NULL OR length(local_evento) <= 200),
  atracao         text CHECK (atracao IS NULL OR length(atracao) <= 200),
  cardapio        text CHECK (cardapio IS NULL OR length(cardapio) <= 1000),
  valor_pessoa    numeric(10,2) CHECK (valor_pessoa IS NULL OR valor_pessoa >= 0),
  precisa_reserva boolean NOT NULL DEFAULT false,
  contato_reserva text CHECK (contato_reserva IS NULL OR length(contato_reserva) <= 100),
  observacoes     text CHECK (observacoes IS NULL OR length(observacoes) <= 1000),
  estado          text NOT NULL DEFAULT 'rascunho' CHECK (estado IN ('rascunho')),
  criado_em       timestamptz NOT NULL DEFAULT now(),
  atualizado_em   timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (organizacao_id, id),
  CHECK (hora_fim > hora_inicio)
);

ALTER TABLE servicos.fichas_restaurante ENABLE ROW LEVEL SECURITY;
ALTER TABLE servicos.fichas_restaurante FORCE ROW LEVEL SECURITY;
CREATE POLICY isolamento ON servicos.fichas_restaurante
  USING (organizacao_id = plataforma.contexto_organizacao())
  WITH CHECK (organizacao_id = plataforma.contexto_organizacao());

ALTER TABLE servicos.eventos_restaurante ENABLE ROW LEVEL SECURITY;
ALTER TABLE servicos.eventos_restaurante FORCE ROW LEVEL SECURITY;
CREATE POLICY isolamento ON servicos.eventos_restaurante
  USING (organizacao_id = plataforma.contexto_organizacao())
  WITH CHECK (organizacao_id = plataforma.contexto_organizacao());

GRANT SELECT, INSERT, UPDATE ON servicos.fichas_restaurante TO meunier_app;
GRANT SELECT, INSERT, UPDATE ON servicos.eventos_restaurante TO meunier_app;

INSERT INTO identidade.funcionalidades (codigo, titulo, descricao, icone, href, grupo, permissao, ordem) VALUES
 ('portal.restaurante', 'Restaurante', 'Cadastre os eventos do restaurante', 'calendario', '/portal/restaurante', 'Portal', 'restaurante.gerenciar', 65)
ON CONFLICT (codigo) DO NOTHING;
