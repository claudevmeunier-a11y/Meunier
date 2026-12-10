# Changelog

## [Não publicado] — Fase 1 (fundação, backend)
### Adicionado
- Migrações 0001 a 0005: plataforma, identidade, auditoria, RLS e catálogo inicial.
- Autenticação com scrypt, sessões opacas, bloqueio por falhas e TOTP (MFA).
- Organizações com papéis padrão, participações, permissões e segregação de funções.
- Licenças, habilitação de módulos e regra de dependências no banco.
- Auditoria somente de inclusão.
- Scripts de migração, backup e restauração com verificação de integridade.
- 43 testes automatizados (isolamento, autorização, módulos, autenticação, criptografia, auditoria e backup).
- Documentação obrigatória.

### Observações
- A migração 0004 foi ajustada durante a Fase 1, antes de qualquer implantação, para restringir o acesso do papel de plataforma à coluna `id` de participações. A partir da primeira implantação, mudanças em migrações aplicadas exigirão nova migração.
