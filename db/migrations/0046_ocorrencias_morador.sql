-- 0046 | Serviços online do morador: reclamações, sugestões, elogios e solicitações de manutenção.
-- Categoria vem de lista fixa (para colher dados). Anexo opcional: imagem ou PDF, cifrado.
-- Nenhum registro é apagado; o morador vê só os próprios pedidos.

CREATE TABLE servicos.ocorrencias (
  organizacao_id  uuid NOT NULL REFERENCES plataforma.organizacoes(id),
  id              uuid NOT NULL DEFAULT gen_random_uuid(),
  protocolo       text NOT NULL CHECK (protocolo ~ '^OC-[0-9]{8}-[A-Z0-9]{6}$'),
  tipo            text NOT NULL CHECK (tipo IN ('reclamacao','sugestao','elogio','manutencao')),
  categoria       text NOT NULL CHECK (categoria IN ('iluminacao','agua_esgoto','barulho','areas_comuns','limpeza','seguranca','outros')),
  titulo          text NOT NULL CHECK (length(titulo) BETWEEN 1 AND 200),
  descricao       text NOT NULL CHECK (length(descricao) BETWEEN 1 AND 3000),
  estado          text NOT NULL DEFAULT 'recebido' CHECK (estado IN ('recebido','em_analise','respondido')),
  resposta        text CHECK (resposta IS NULL OR length(resposta) BETWEEN 1 AND 3000),
  respondido_por  uuid REFERENCES identidade.usuarios(id),
  respondido_em   timestamptz,
  anexo_nome      text CHECK (anexo_nome IS NULL OR length(anexo_nome) BETWEEN 1 AND 200),
  anexo_tipo      text CHECK (anexo_tipo IS NULL OR anexo_tipo IN ('application/pdf','image/jpeg','image/png','image/webp')),
  anexo_tamanho   integer CHECK (anexo_tamanho IS NULL OR anexo_tamanho BETWEEN 1 AND 10485760),
  anexo_dados     bytea,
  criado_por      uuid NOT NULL REFERENCES identidade.usuarios(id),
  criado_em       timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (organizacao_id, id),
  UNIQUE (organizacao_id, protocolo),
  CHECK ((anexo_dados IS NULL) = (anexo_nome IS NULL)),
  CHECK ((estado = 'respondido') = (respondido_em IS NOT NULL))
);

ALTER TABLE servicos.ocorrencias ENABLE ROW LEVEL SECURITY;
ALTER TABLE servicos.ocorrencias FORCE ROW LEVEL SECURITY;
CREATE POLICY isolamento ON servicos.ocorrencias
  USING (organizacao_id = plataforma.contexto_organizacao())
  WITH CHECK (organizacao_id = plataforma.contexto_organizacao());

INSERT INTO identidade.permissoes (codigo, modulo, descricao) VALUES
 ('ocorrencias.administrar', 'portal_morador', 'Analisar e responder reclamações, sugestões, elogios e solicitações dos moradores')
ON CONFLICT (codigo) DO NOTHING;

INSERT INTO identidade.papel_permissoes (organizacao_id, papel_id, permissao)
SELECT p.organizacao_id, p.id, x.permissao
  FROM identidade.papeis p
 CROSS JOIN (VALUES ('administrador', 'ocorrencias.administrar'), ('diretoria', 'ocorrencias.administrar')) AS x(codigo, permissao)
 WHERE p.codigo = x.codigo
ON CONFLICT DO NOTHING;

GRANT SELECT, INSERT, UPDATE ON servicos.ocorrencias TO meunier_app;
