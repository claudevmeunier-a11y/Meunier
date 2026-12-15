# Arquitetura

## Decisões (registro)
| ID | Decisão | Motivo | Status |
|---|---|---|---|
| D-01 | Monólito modular, sem microsserviços | Simplicidade inicial, spec seção 4 | Aprovada |
| D-02 | PostgreSQL como fonte única da verdade | Portabilidade e RLS nativo | Aprovada |
| D-03 | Infraestrutura inicial: Opção A (Supabase + Vercel) | Aprovada pelo proprietário; migração para B possível | Aprovada (sem contratação) |
| D-04 | Repositório na conta pessoal do proprietário | Produto sob controle do proprietário, spec seção 2 | Aprovada (repositório remoto pendente de conexão GitHub) |
| D-05 | SQL direto com migrações SQL versionadas (sem ORM) | RLS, grants e triggers ficam explícitos e revisáveis; uma dependência a menos. Desvio da proposta inicial (Drizzle/Prisma) | Proposta para revisão |
| D-06 | Fase 1 somente backend; Next.js entra na Fase 2 | Foco na fundação testada antes da interface | Proposta para revisão |
| D-07 | Autenticação própria (scrypt + sessões opacas + TOTP) | Sem dependência externa nesta fase; MFA exigido pela spec | Aprovada na Fase 1 |
| D-08 | Isolamento em três camadas: RLS, chaves compostas e autorização no servidor | Spec seção 4 | Aprovada |
| D-10 | `pdfjs-dist` (PDF.js) para o visualizador interno de PDF | O leitor nativo por iframe falha no Safari do iPhone e não permite busca, miniaturas nem controle de download; PDF.js é o padrão da Mozilla, sem custo, roda no navegador | Proposta para revisão |
| D-09 | Backup externo: Cloudflare R2, nível gratuito (10 GB), backups cifrados | Custo zero no início; volume atual de poucos MB. Plano pago somente com nova autorização expressa | Aprovada (conta a criar) |

## Estrutura de código
```
db/migrations/     migrações SQL versionadas (0001–0005)
src/nucleo/        conexão, transação com escopo de organização, erros
src/seguranca/     hash de senha, cifra AES-256-GCM, TOTP
src/identidade/    usuários, sessões, MFA, participações e modelos de papel
src/autorizacao/   permissões efetivas e exigência por permissão
src/plataforma/    organizações, licenças e módulos (operações de super admin)
src/auditoria/     registro de eventos
scripts/           migração, backup e restauração
tests/             testes de isolamento, autorização, módulos, autenticação, auditoria e backup
```

## Módulos e licenças
Um módulo só está ativo se a organização estiver ativa, o módulo e suas dependências estiverem habilitados, e cada um estiver coberto por licença vigente (plano ou lista explícita). A função `plataforma.modulo_ativo` implementa essa regra no banco.

### Gestor do Sistema (módulo de governança)
Módulo separado dos módulos da Associação, com página principal **Dashboard do Gestor do Sistema** (System Admin Dashboard). Cuida da administração tecnológica, configuração, segurança e governança da plataforma.

Hierarquia recomendada:
1. Dashboard do Gestor do Sistema, governança tecnológica da plataforma.
2. Plataforma de Gestão Integrada, com os módulos Diretoria, Administrativo, Obras, Jurídico, Manutenção, Segurança, Food Truck, Restaurante e Morador.

Funcionalidades previstas (requisitos futuros): gestão de usuários, perfis e permissões; módulos e funcionalidades; configurações gerais e institucionais; identidade visual; integrações e APIs; notificações; parâmetros operacionais; monitoramento de disponibilidade, erros e armazenamento; logs e auditoria; backups e restauração; controle de versões e atualizações; segurança e sessões; ambientes de desenvolvimento, homologação e produção.

Diretrizes: usar o Design System do projeto; não dar acesso automático a dados financeiros, jurídicos, pessoais ou administrativos; preparar o isolamento multi-tenant (condomínios e associações distintos, com dados, configurações e identidades separados).

## Integrações
| Sistema | Situação | Fonte de verdade | Observação |
|---|---|---|---|
| Sentinel | Existente, API não confirmada | A definir por campo | Não presumir API. Importação/exportação controlada se não houver API |
| Assistendor | Existente, API não confirmada | A definir por campo | Mesma regra. Boletos não são tratados sem autorização |
| Serpro (validação de nome por CPF) | Não contratado | — | Exige contrato e base legal. Fase futura |
| Notificações push, e-mail, SMS, WhatsApp | Não contratados | — | Notificações internas primeiro (spec seção 16) |

## Custos previstos
Fases 0 e 1: **R$ 0**. Nenhum serviço pago foi contratado.

Referências para staging e produção (valores de fontes de terceiros; conferir na data da contratação):
- Supabase Pro: US$ 25/mês por organização. Inclui US$ 10 em créditos de compute. O [limite de gasto](https://supabase.com/docs/guides/platform/spend-cap) não cobre compute. Fonte: [preços](https://supabase.com/pricing).
- Vercel Pro: cerca de US$ 20/usuário/mês. Fonte: [preços](https://vercel.com/pricing). O plano Hobby é [restrito a uso não comercial](https://vercel.com/docs/limits/fair-use-guidelines); antes de usar com clientes, validar o enquadramento.
- Domínio, backup externo, e-mail, push, Serpro e IA: a cotar.
