# Instruções operacionais — MEUNIER

Especificação completa: [PROMPT_MESTRE.md](PROMPT_MESTRE.md). Em conflito, a especificação prevalece.

## Regras de trabalho
- Implementar uma fase por vez. Aguardar aprovação antes de iniciar a próxima.
- Não declarar funcionalidade pronta sem testes.
- Usar somente dados sintéticos em desenvolvimento e testes. Nunca usar dados reais.
- Não contratar serviços pagos, nem criar contas em serviços de terceiros, sem autorização expressa.
- Não gravar credenciais, segredos ou dados pessoais no repositório.
- Atualizar a documentação obrigatória a cada mudança aprovada (ver lista no README).

## Regras de segurança
- Toda tabela de cliente tem `organization_id` e RLS habilitado com `FORCE`.
- Toda operação de cliente roda com `comOrganizacao(...)`. Sem contexto, nada é visível.
- Validar permissões no servidor (`exigir`) e módulos ativos (`plataforma.modulo_ativo`). Ocultar menus não é controle de acesso.
- Auditoria é somente de inclusão. Registrar eventos na mesma transação da ação.
- O papel de plataforma (`meunier_plataforma`) não pode ler senhas, sessões, MFA ou vínculos pessoais.

## Design
- Toda nova interface deve respeitar o [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md). Usar os componentes e tokens centralizados, nunca cores ou estilos soltos por página.

## Comandos
- `npm test` antes de qualquer commit.
- `npm run typecheck` antes de qualquer commit.
