# Segurança

## Controles implementados (Fase 1)
- **Isolamento entre organizações:** RLS com `FORCE`, chaves compostas e testes com IDs de outra organização (`tests/isolamento.test.ts`).
- **Falha fechada:** sem contexto de organização, nenhuma linha de cliente é visível.
- **Senhas:** scrypt (N=2^15, r=8, p=1), sal aleatório de 16 bytes, mínimo de 12 caracteres.
- **Bloqueio de conta:** 5 falhas bloqueiam por 15 minutos. Mensagem de erro genérica, sem revelar se a conta existe.
- **Sessões:** token aleatório de 256 bits; banco guarda somente o hash; validade de 8 horas; revogáveis.
- **MFA (TOTP RFC 6238):** segredo cifrado com AES-256-GCM; ativação só após código válido; login exige código quando ativo.
- **Segregação de funções:** pares conflitantes de permissão são bloqueados no banco.
- **Módulos:** permissão de módulo só vale com o módulo ativo, verificada no servidor.
- **Auditoria:** eventos de login, falhas, MFA, participações, módulos e licenças. Somente inclusão.
- **Privilégio mínimo:** papéis de banco separados; super admin sem acesso a dados pessoais.
- **Segredos:** fora do repositório (`.env*` ignorado). Chave de cifra por variável de ambiente.

## Pendências de segurança (antes de produção)
- Limite de taxa por IP nas rotas de login (hoje só há bloqueio por conta).
- Proteção contra reutilização de código TOTP dentro da janela.
- Revogação de todas as sessões ao trocar senha ou desativar participante.
- Trocar senhas de desenvolvimento dos papéis de banco por segredos gerenciados.
- Limite de sessões simultâneas e renovação de sessão.
- Verificação de conflito também ao alterar as permissões de um papel já atribuído.
- Varredura de dependências e revisão de código de terceiros.
- Teste de penetração externo, após a Fase 2.
- Validação jurídica de LGPD (base legal, retenção, menores e dados sensíveis).

## Matriz de permissões (fase 1)
| Permissão | Módulo | Papéis padrão |
|---|---|---|
| org.ver | — | administrador, diretoria, gerente_administrativo |
| org.configurar | — | administrador |
| usuarios.ver | — | administrador, diretoria, gerente_administrativo |
| usuarios.gerenciar | — | administrador |
| papeis.gerenciar | — | administrador |
| auditoria.ver | — | administrador, diretoria |
| modulos.ver | — | administrador, diretoria, gerente_administrativo |
| exportacao.solicitar | — | administrador |
| financeiro.ver | financeiro | diretoria, gerente_administrativo |
| financeiro.lancar | financeiro | gerente_administrativo |
| financeiro.aprovar_fechamento | financeiro | diretoria |

Conflito: `financeiro.lancar` × `financeiro.aprovar_fechamento` (não podem estar no mesmo participante).
