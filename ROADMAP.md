# Roadmap

| Fase | Escopo | Estado |
|---|---|---|
| 0 | Planejamento: inventário, stack, custos, arquitetura, riscos | Concluída (aprovada em 10/12/2026) |
| 1 | Fundação: repositório, ambientes, autenticação, tenants, permissões, módulos, auditoria, backup, testes de isolamento | **Em andamento: núcleo concluído, pendências listadas abaixo** |
| 2 | Site público e CMS; identidade Golden Park; portal básico e PWA | Aguarda aprovação |
| 3 | Administração e cadastros mestres; importação e validação | Pendente |
| 4 | Biblioteca e arquivo documental | Pendente |
| 5 | Contratos | Pendente |
| 6 | Mudanças, saídas e processos | Pendente |
| 7 | Frotas e integração de custos | Pendente |
| 8 | Financeiro, orçamento, fundo de reserva e transparência | Pendente |
| 9 | Agenda avançada, food trucks e reservas | Pendente |
| 10 | Olívia, integrações e automações | Pendente |
| 11 | Validação com segundo tenant fictício (condomínio de 24 unidades) e piloto externo | Pendente |

## Critérios de aceite da Fase 1
- [x] Isolamento entre organizações, inclusive por IDs conhecidos
- [x] Módulos desabilitados ou sem licença não funcionam no servidor
- [x] Desativar módulo preserva dados
- [x] Autenticação com bloqueio, sessões revogáveis e MFA
- [x] Auditoria somente de inclusão
- [x] Segregação de funções no banco
- [x] Backup e restauração testados (base local)
- [ ] Repositório remoto no GitHub (aguarda conexão da conta)
- [ ] CI executando `npm test` a cada alteração
- [ ] Revisão das pendências de segurança listadas em SEGURANCA.md
- [ ] Demonstração e aceite pelo proprietário

## Pendências técnicas da Fase 1
- Limite de taxa por IP no login e proteção contra reuso de TOTP.
- Exportação completa dos dados da organização (permissão existe; funcionalidade pendente).
- Criação de papéis customizados pela organização (`papeis.gerenciar` existe; API pendente).
