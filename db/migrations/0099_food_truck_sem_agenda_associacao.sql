-- 0099 | Perfil Food Truck: acesso só à própria área (visão geral, agendamento, histórico e cadastro).
-- Retira "agenda.ver" (agenda da associação) do papel Food truck em todas as organizações.
DELETE FROM identidade.papel_permissoes pp
 USING identidade.papeis r
 WHERE r.organizacao_id = pp.organizacao_id AND r.id = pp.papel_id
   AND r.codigo = 'food_truck' AND pp.permissao = 'agenda.ver';
