-- 0057 | Agenda única: a card "Calendário da associação" sai do menu; a card "Agenda" (/portal/eventos) fica,
-- com o subtítulo que lista os calendários.
UPDATE identidade.funcionalidades SET ativo = false WHERE codigo = 'portal.agenda';
UPDATE identidade.funcionalidades
   SET titulo = 'Agenda', descricao = 'Eventos da associação, restaurante e food trucks'
 WHERE codigo = 'portal.eventos';
