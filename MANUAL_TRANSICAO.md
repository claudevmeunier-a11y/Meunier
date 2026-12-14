# Manual de transição

Objetivo: garantir que a organização continue com acesso aos seus dados, documentos e histórico após mudança de diretoria, de administrador ou de fornecedor do sistema.

## Princípios
- As contas institucionais (e-mail, domínio, dados) ficam sob controle da organização.
- O histórico é preservado: participações e módulos são desativados, não apagados.
- A trilha de auditoria é somente de inclusão.

## Passos ao trocar o administrador
1. Adicionar o novo administrador como participante, com papel `administrador`.
2. Confirmar que o novo administrador acessa a organização.
3. Desativar o participante anterior (o histórico é mantido).
4. Registrar a troca na auditoria (feito automaticamente pelo sistema).

## Passos para encerrar uma organização
1. Gerar a exportação dos dados com `exportarOrganizacao` (permissão `exportacao.solicitar`).
2. Confirmar o recebimento pela organização.
3. Suspender a organização. Os dados permanecem.

## Pendências
- Procedimento de entrega de chaves de cifra e credenciais à nova administração, quando houver.
