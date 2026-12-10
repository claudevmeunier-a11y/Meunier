# Manual administrativo

> Ainda não há interface. As operações abaixo são feitas pelo código (serviços). A interface chega na Fase 2.

## Área administrativa do site

Esta área serve para editar o conteúdo público do site Golden Park Ecolazer Residence.

1. Escreva ou ajuste o texto no campo do bloco desejado e clique em "Salvar rascunho".
2. Envie o rascunho para revisão. Quem escreveu não pode revisar nem publicar o próprio texto.
3. Depois da revisão, publique. Apenas o conteúdo publicado aparece para os visitantes.

Para entrar, use seu e-mail, sua senha e o código de 6 números do aplicativo autenticador. Não compartilhe sua senha nem o código.

## Papéis padrão de cada organização
- **Administrador:** gerencia participantes, papéis, configurações e auditoria.
- **Diretoria:** consulta indicadores e aprova fechamento financeiro. Não lança despesas.
- **Gerente administrativo:** lança despesas e consulta o financeiro. Não aprova fechamento.

## Operações previstas na Fase 1
| Operação | Quem pode | Serviço |
|---|---|---|
| Adicionar participante com papéis | Administrador | `adicionarParticipante` |
| Desativar participante (sem apagar histórico) | Administrador | `desativarParticipante` |
| Criar papel customizado | Administrador | `criarPapel` |
| Exportar todos os dados da organização (JSON) | Administrador | `exportarOrganizacao` |
| Trocar a própria senha (encerra as sessões) | Qualquer participante | `trocarSenha` |
| Habilitar ou desabilitar módulo | Super admin de plataforma | `definirModulo` |
| Criar licença | Super admin de plataforma | `criarLicenca` |
| Suspender organização | Super admin de plataforma | `alterarStatusOrganizacao` |

## Regras que o sistema aplica
- Um participante não pode acumular `financeiro.lancar` e `financeiro.aprovar_fechamento`.
- Um módulo só funciona com licença vigente, habilitação e dependências ativas.
- Cinco falhas de senha bloqueiam a conta por 15 minutos. Trinta tentativas de um mesmo IP em 15 minutos são bloqueadas.
- Cada usuário tem no máximo cinco sessões ativas. A sexta mais recente revoga a mais antiga.
- Desativar participante ou módulo não apaga dados.

## Pendente
- Interface para as operações acima (Fase 2).
