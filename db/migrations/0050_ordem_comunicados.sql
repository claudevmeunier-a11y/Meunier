-- 0050 | Comunicados passa a ficar entre os primeiros itens do menu.
UPDATE identidade.funcionalidades SET ordem = 15 WHERE codigo = 'admin.comunicados';
