-- 0069 | Reservas de áreas comuns: espaços (cadastrados pela administração) e reservas por hora, com aprovação.
CREATE SCHEMA IF NOT EXISTS reservas;

CREATE TABLE reservas.espacos (
  organizacao_id  uuid NOT NULL REFERENCES plataforma.organizacoes(id),
  id              uuid NOT NULL DEFAULT gen_random_uuid(),
  nome            text NOT NULL CHECK (length(nome) BETWEEN 1 AND 80),
  descricao       text CHECK (descricao IS NULL OR length(descricao) <= 1000),
  aprovacao       text NOT NULL DEFAULT 'aprovacao' CHECK (aprovacao IN ('automatica','aprovacao')),
  capacidade      integer CHECK (capacidade IS NULL OR capacidade BETWEEN 1 AND 500),
  duracao_minutos integer NOT NULL DEFAULT 60 CHECK (duracao_minutos IN (30, 60, 90, 120)),
  mobiliado       boolean NOT NULL DEFAULT false,
  preco           numeric(10,2) CHECK (preco IS NULL OR preco >= 0),
  regras_nome     text CHECK (regras_nome IS NULL OR length(regras_nome) BETWEEN 1 AND 200),
  regras_pdf      bytea CHECK (regras_pdf IS NULL OR length(regras_pdf) <= 5242880),
  funcionamento_inicio integer NOT NULL DEFAULT 8 CHECK (funcionamento_inicio BETWEEN 0 AND 23),
  funcionamento_fim    integer NOT NULL DEFAULT 22 CHECK (funcionamento_fim BETWEEN 1 AND 24),
  ativo           boolean NOT NULL DEFAULT true,
  criado_em       timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (organizacao_id, id),
  UNIQUE (organizacao_id, nome)
);

CREATE TABLE reservas.reservas (
  organizacao_id  uuid NOT NULL REFERENCES plataforma.organizacoes(id),
  id              uuid NOT NULL DEFAULT gen_random_uuid(),
  espaco_id       uuid NOT NULL,
  usuario_id      uuid NOT NULL REFERENCES identidade.usuarios(id),
  data            date NOT NULL,
  hora            integer NOT NULL CHECK (hora BETWEEN 0 AND 23),
  estado          text NOT NULL CHECK (estado IN ('pendente','aprovada','recusada','cancelada')),
  criado_em       timestamptz NOT NULL DEFAULT now(),
  decidido_por    uuid REFERENCES identidade.usuarios(id),
  decidido_em     timestamptz,
  PRIMARY KEY (organizacao_id, id),
  FOREIGN KEY (organizacao_id, espaco_id) REFERENCES reservas.espacos (organizacao_id, id)
);

-- Um horário só pode estar pedido ou reservado uma vez.
CREATE UNIQUE INDEX reservas_horario_ativo ON reservas.reservas (organizacao_id, espaco_id, data, hora)
  WHERE estado IN ('pendente','aprovada');

ALTER TABLE reservas.espacos ENABLE ROW LEVEL SECURITY;
ALTER TABLE reservas.espacos FORCE ROW LEVEL SECURITY;
CREATE POLICY isolamento ON reservas.espacos
  USING (organizacao_id = plataforma.contexto_organizacao())
  WITH CHECK (organizacao_id = plataforma.contexto_organizacao());

ALTER TABLE reservas.reservas ENABLE ROW LEVEL SECURITY;
ALTER TABLE reservas.reservas FORCE ROW LEVEL SECURITY;
CREATE POLICY isolamento ON reservas.reservas
  USING (organizacao_id = plataforma.contexto_organizacao())
  WITH CHECK (organizacao_id = plataforma.contexto_organizacao());

GRANT USAGE ON SCHEMA reservas TO meunier_app;
GRANT SELECT, INSERT, UPDATE ON reservas.espacos, reservas.reservas TO meunier_app;

INSERT INTO identidade.permissoes (codigo, modulo, descricao) VALUES
 ('reservas.ver', 'reservas', 'Ver o calendário de reservas'),
 ('reservas.solicitar', 'reservas', 'Pedir reserva de área comum'),
 ('reservas.gerenciar', 'reservas', 'Cadastrar espaços e aprovar ou recusar reservas')
ON CONFLICT (codigo) DO NOTHING;

INSERT INTO identidade.papel_permissoes (organizacao_id, papel_id, permissao)
SELECT p.organizacao_id, p.id, x.permissao
  FROM identidade.papeis p
 CROSS JOIN (VALUES
   ('administrador', 'reservas.ver'), ('administrador', 'reservas.gerenciar'),
   ('morador', 'reservas.ver'), ('morador', 'reservas.solicitar'),
   ('diretoria', 'reservas.ver'),
   ('gestor_sistema', 'reservas.ver'), ('gestor_sistema', 'reservas.gerenciar')) AS x(codigo, permissao)
 WHERE p.codigo = x.codigo
ON CONFLICT DO NOTHING;

INSERT INTO identidade.funcionalidades (codigo, titulo, descricao, icone, href, grupo, permissao, ordem)
VALUES ('admin.reservas', 'Reservas', 'Espaços e aprovação de reservas', 'calendario', '/admin/reservas', 'Administração', 'reservas.gerenciar', 180)
ON CONFLICT (codigo) DO NOTHING;
