-- 0067 | O card "Pedido de saída" passa a se chamar "Aviso de saída".
UPDATE identidade.funcionalidades SET titulo = 'Aviso de saída' WHERE codigo = 'portal.saida';
