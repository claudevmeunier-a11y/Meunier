-- 0074 | A descrição do card "Minha unidade" passa a citar os documentos da unidade.
UPDATE identidade.funcionalidades
   SET descricao = 'Financeiro, dados e documentos da unidade'
 WHERE codigo = 'portal.unidade';
