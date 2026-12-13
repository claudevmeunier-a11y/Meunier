-- Exclusão de perfil: o vínculo deixa de aparecer na lista, mas o histórico (auditoria) permanece.
ALTER TABLE identidade.participacoes ADD COLUMN IF NOT EXISTS excluido_em timestamptz;
