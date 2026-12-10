# Manual administrativo

> Ainda não há interface. As operações abaixo são feitas pelo código (serviços). A interface chega na Fase 2.

## Papéis padrão de cada organização
- **Administrador:** gerencia participantes, papéis, configurações e auditoria.
- **Diretoria:** consulta indicadores e aprova fechamento financeiro. Não lança despesas.
- **Gerente administrativo:** lança despesas e consulta o financeiro. Não aprova fechamento.

## Operações previstas na Fase 1
| Operação | Quem pode | Serviço |
|---|---|---|
| Adicionar participante com papéis | Administrador | `adicionarParticipante` |
| Desativar participante (sem apagar histórico) | Administrador | `desativarParticipante` |
| Habilitar ou desabilitar módulo | Super admin de plataforma | `definirModulo` |
| Criar licença | Super admin de plataforma | `criarLicenca` |
| Suspender organização | Super admin de plataforma | `alterarStatusOrganizacao` |

## Regras que o sistema aplica
- Um participante não pode acumular `financeiro.lancar` e `financeiro.aprovar_fechamento`.
- Um módulo só funciona com licença vigente, habilitação e dependências ativas.
- Desativar participante ou módulo não apaga dados.

## Pendente
- Exportação completa dos dados da organização.
- Interface para as operações acima.
