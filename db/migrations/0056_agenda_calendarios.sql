-- 0056 | Agenda única com calendários: Associação, Restaurante e Food Truck.
-- Administração cadastra sempre como Associação; Restaurante, sempre como Restaurante.
-- Só o Gestor do sistema (agenda.escolher) escolhe o calendário do evento.

ALTER TABLE servicos.eventos_associacao DROP CONSTRAINT IF EXISTS eventos_associacao_agenda_check;
ALTER TABLE servicos.eventos_associacao
  ADD COLUMN IF NOT EXISTS agenda text NOT NULL DEFAULT 'associacao',
  ADD CONSTRAINT eventos_associacao_agenda_check CHECK (agenda IN ('associacao','restaurante','food_truck'));

INSERT INTO identidade.permissoes (codigo, modulo, descricao) VALUES
 ('agenda.escolher', 'portal_morador', 'Escolher o calendário do evento (Associação, Restaurante ou Food Truck)'),
 ('sistema.configurar', 'cadastro_basico', 'Configurações do sistema (tela do gestor do sistema)')
ON CONFLICT (codigo) DO NOTHING;

INSERT INTO identidade.papel_permissoes (organizacao_id, papel_id, permissao)
SELECT p.organizacao_id, p.id, x.permissao
  FROM identidade.papeis p
 CROSS JOIN (VALUES ('agenda.escolher'), ('sistema.configurar')) AS x(permissao)
 WHERE p.codigo = 'gestor_sistema'
ON CONFLICT DO NOTHING;
