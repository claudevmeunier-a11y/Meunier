-- 0097 | Ordens de serviço dos setores de Manutenção e Segurança.
-- A Administração abre e cancela; cada setor vê e executa só as próprias ordens; a Diretoria consulta.
-- Nada é apagado: cancelamento exige motivo e cada mudança fica em movimentos (somente inclusão).

CREATE TABLE servicos.ordens_servico (
  organizacao_id      uuid NOT NULL REFERENCES plataforma.organizacoes(id),
  id                  uuid NOT NULL DEFAULT gen_random_uuid(),
  ano                 integer NOT NULL CHECK (ano BETWEEN 2020 AND 2100),
  sequencia           integer NOT NULL CHECK (sequencia > 0),
  setor               text NOT NULL CHECK (setor IN ('manutencao','seguranca')),
  titulo              text NOT NULL CHECK (length(titulo) BETWEEN 1 AND 200),
  descricao           text NOT NULL CHECK (length(descricao) BETWEEN 1 AND 3000),
  local_servico       text NOT NULL CHECK (length(local_servico) BETWEEN 1 AND 200),
  prioridade          text NOT NULL DEFAULT 'normal' CHECK (prioridade IN ('baixa','normal','alta','urgente')),
  responsavel         text CHECK (responsavel IS NULL OR length(responsavel) BETWEEN 1 AND 200),
  prazo               date,
  ocorrencia_sentinel text CHECK (ocorrencia_sentinel IS NULL OR ocorrencia_sentinel ~ '^[0-9]{1,10}$'),
  estado              text NOT NULL DEFAULT 'aberta' CHECK (estado IN ('aberta','em_execucao','concluida','cancelada')),
  executado_por       text CHECK (executado_por IS NULL OR length(executado_por) BETWEEN 1 AND 200),
  servico_realizado   text CHECK (servico_realizado IS NULL OR length(servico_realizado) BETWEEN 1 AND 3000),
  motivo_cancelamento text CHECK (motivo_cancelamento IS NULL OR length(motivo_cancelamento) BETWEEN 1 AND 1000),
  criado_por          uuid NOT NULL REFERENCES identidade.usuarios(id),
  criado_em           timestamptz NOT NULL DEFAULT now(),
  encerrado_em        timestamptz,
  PRIMARY KEY (organizacao_id, id),
  UNIQUE (organizacao_id, ano, sequencia),
  CHECK ((estado IN ('concluida','cancelada')) = (encerrado_em IS NOT NULL)),
  CHECK ((estado = 'concluida') = (servico_realizado IS NOT NULL AND executado_por IS NOT NULL)),
  CHECK ((estado = 'cancelada') = (motivo_cancelamento IS NOT NULL))
);
CREATE INDEX ordens_servico_fila_idx ON servicos.ordens_servico (organizacao_id, setor, estado, prazo);

CREATE TABLE servicos.ordens_servico_movimentos (
  organizacao_id  uuid NOT NULL REFERENCES plataforma.organizacoes(id),
  id              bigint GENERATED ALWAYS AS IDENTITY,
  ordem_id        uuid NOT NULL,
  acao            text NOT NULL CHECK (acao IN ('aberta','em_execucao','concluida','cancelada')),
  detalhe         text CHECK (detalhe IS NULL OR length(detalhe) <= 3000),
  usuario_id      uuid NOT NULL REFERENCES identidade.usuarios(id),
  criado_em       timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (organizacao_id, id),
  FOREIGN KEY (organizacao_id, ordem_id) REFERENCES servicos.ordens_servico (organizacao_id, id)
);
CREATE INDEX ordens_servico_movimentos_idx ON servicos.ordens_servico_movimentos (organizacao_id, ordem_id, id);

-- Fotos cifradas: do pedido (abertura) e da execução (conclusão).
CREATE TABLE servicos.ordens_servico_fotos (
  organizacao_id  uuid NOT NULL REFERENCES plataforma.organizacoes(id),
  id              uuid NOT NULL DEFAULT gen_random_uuid(),
  ordem_id        uuid NOT NULL,
  momento         text NOT NULL CHECK (momento IN ('pedido','execucao')),
  nome            text NOT NULL CHECK (length(nome) BETWEEN 1 AND 200),
  tipo            text NOT NULL CHECK (tipo IN ('image/jpeg','image/png','image/webp')),
  dados           bytea NOT NULL,
  criado_por      uuid NOT NULL REFERENCES identidade.usuarios(id),
  criado_em       timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (organizacao_id, id),
  FOREIGN KEY (organizacao_id, ordem_id) REFERENCES servicos.ordens_servico (organizacao_id, id)
);
CREATE INDEX ordens_servico_fotos_idx ON servicos.ordens_servico_fotos (organizacao_id, ordem_id);

ALTER TABLE servicos.ordens_servico ENABLE ROW LEVEL SECURITY;
ALTER TABLE servicos.ordens_servico FORCE ROW LEVEL SECURITY;
CREATE POLICY isolamento ON servicos.ordens_servico
  USING (organizacao_id = plataforma.contexto_organizacao())
  WITH CHECK (organizacao_id = plataforma.contexto_organizacao());
ALTER TABLE servicos.ordens_servico_movimentos ENABLE ROW LEVEL SECURITY;
ALTER TABLE servicos.ordens_servico_movimentos FORCE ROW LEVEL SECURITY;
CREATE POLICY isolamento ON servicos.ordens_servico_movimentos
  USING (organizacao_id = plataforma.contexto_organizacao())
  WITH CHECK (organizacao_id = plataforma.contexto_organizacao());
ALTER TABLE servicos.ordens_servico_fotos ENABLE ROW LEVEL SECURITY;
ALTER TABLE servicos.ordens_servico_fotos FORCE ROW LEVEL SECURITY;
CREATE POLICY isolamento ON servicos.ordens_servico_fotos
  USING (organizacao_id = plataforma.contexto_organizacao())
  WITH CHECK (organizacao_id = plataforma.contexto_organizacao());

GRANT SELECT, INSERT, UPDATE ON servicos.ordens_servico TO meunier_app;
GRANT SELECT, INSERT ON servicos.ordens_servico_movimentos TO meunier_app;
GRANT SELECT, INSERT ON servicos.ordens_servico_fotos TO meunier_app;

INSERT INTO identidade.permissoes (codigo, modulo, descricao) VALUES
 ('ordens_servico.ver',                 'portal_morador', 'Abrir a tela de ordens de serviço'),
 ('ordens_servico.consultar_todas',     'portal_morador', 'Consultar as ordens de serviço de todos os setores'),
 ('ordens_servico.gerenciar',           'portal_morador', 'Abrir, acompanhar e cancelar ordens de serviço de todos os setores'),
 ('ordens_servico.executar_manutencao', 'portal_morador', 'Ver e executar as ordens de serviço da Manutenção'),
 ('ordens_servico.executar_seguranca',  'portal_morador', 'Ver e executar as ordens de serviço da Segurança')
ON CONFLICT (codigo) DO NOTHING;

INSERT INTO identidade.papeis (organizacao_id, codigo, nome)
SELECT o.id, x.codigo, x.nome
  FROM plataforma.organizacoes o
 CROSS JOIN (VALUES ('manutencao', 'Setor de Manutenção'), ('seguranca', 'Setor de Segurança')) AS x(codigo, nome)
ON CONFLICT (organizacao_id, codigo) DO NOTHING;

INSERT INTO identidade.papel_permissoes (organizacao_id, papel_id, permissao)
SELECT p.organizacao_id, p.id, x.permissao
  FROM identidade.papeis p
  JOIN (VALUES
    ('administrador',  'ordens_servico.ver'), ('administrador',  'ordens_servico.gerenciar'),
    ('gestor_sistema', 'ordens_servico.ver'), ('gestor_sistema', 'ordens_servico.gerenciar'),
    ('diretoria',      'ordens_servico.ver'), ('diretoria',      'ordens_servico.consultar_todas'),
    ('manutencao',     'ordens_servico.ver'), ('manutencao',     'ordens_servico.executar_manutencao'),
    ('seguranca',      'ordens_servico.ver'), ('seguranca',      'ordens_servico.executar_seguranca')
  ) AS x(codigo, permissao) ON x.codigo = p.codigo
ON CONFLICT DO NOTHING;

INSERT INTO identidade.funcionalidades (codigo, titulo, descricao, icone, href, grupo, permissao, ordem) VALUES
 ('admin.ordens_servico', 'Ordens de serviço', 'Serviços da Manutenção e da Segurança', 'doc', '/admin/ordens-servico', 'Administração', 'ordens_servico.ver', 176)
ON CONFLICT (codigo) DO NOTHING;
