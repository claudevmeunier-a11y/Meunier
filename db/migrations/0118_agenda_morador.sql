-- 0118 | Morador vê a Agenda Oficial da associação (a mesma exibida na administração): permissão agenda.ver para o papel morador.
-- Só inclusão de permissão; nenhum dado muda. Criar ou editar eventos continua exigindo agenda.criar.

INSERT INTO identidade.papel_permissoes (organizacao_id, papel_id, permissao)
SELECT p.organizacao_id, p.id, 'agenda.ver'
  FROM identidade.papeis p
 WHERE p.codigo = 'morador'
ON CONFLICT DO NOTHING;
