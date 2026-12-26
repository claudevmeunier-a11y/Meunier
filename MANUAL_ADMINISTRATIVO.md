# Manual administrativo

> Ainda não há interface. As operações abaixo são feitas pelo código (serviços). A interface chega na Fase 2.

## Painel administrativo

Acesse por Administração › Painel administrativo (`/admin/painel`).
- Os quatro cartões mostram as solicitações dos serviços online. Clique para abrir a lista já filtrada (Solicitações, no menu). Na lista, filtre por situação, tipo, protocolo ou unidade.
- A fila mostra as cinco solicitações prioritárias. "Analisar" abre os Serviços online.
- A agenda do painel mostra os compromissos do dia escolhido. Use as setas para mudar de semana.
- Em Agenda (menu), escolha Dia, Semana, Mês ou Lista. Clique num compromisso para ver, editar ou cancelar (com motivo). "Novo compromisso" cria um evento na agenda da Associação; sem horário, ele aparece como "dia todo". Eventos do Restaurante e visitas de food truck são só consulta aqui.
- Ficha do fornecedor → "Editar ficha a pedido do fornecedor": use quando o fornecedor tiver dificuldade com o portal. Endereço e CPF só aparecem para quem pode ver documentos. A alteração fica na auditoria.
- Central do Food → Fornecedores → "Novo fornecedor": informe nome fantasia, categoria, e-mail de login e WhatsApp. O cadastro entra em análise; depois, na ficha, use "Gerar senha temporária" em "Acesso ao portal" e entregue ao fornecedor.
- O botão ☰ recolhe ou expande o menu. No celular, ele abre o menu lateral.
- O sino mostra as notificações não lidas. Clique em uma para abrir o registro; ela fica marcada como lida só para você. Use "Ver histórico" para os últimos 30 dias.
- A busca no topo mostra sugestões enquanto você digita: unidades, quadras, moradores, proprietários e protocolos que a sua conta pode ver. Use as setas e Enter para abrir, ou Esc para fechar.
- Em "Analisar", a tela do pedido mostra dados, documentos, histórico e etapas. Ali você registra observações (internas ou para o solicitante) e pede complementação ao morador; quando ele resolver, marque como resolvida.
- No bloco Atendimento do pedido, use "Assumir atendimento" para ficar responsável ou "Atribuir a" para passar a um colega. Ele recebe uma notificação. Na lista, o filtro "Minhas" mostra os pedidos sob sua responsabilidade.
- O registro em nome do solicitante não tem botão no painel. Pelo endereço `/admin/solicitacoes/nova`, a administração registra uma autorização de mudança em nome do solicitante (por exemplo, atendimento no balcão). Ele recebe um código no e-mail para confirmar e enviar os documentos. O pedido fica marcado como aberto pela administração, com o seu nome.
- No bloco Setores do pedido, o setor atual registra o parecer (conferido ou pendência) e encaminha ao próximo: Administradora externa → Administração → Setor de Obras. O parecer não aprova o pedido; a decisão final é do Setor de Obras.
- Os prazos ficam em Configurações › Prazos das solicitações (`/admin/prazos`). Só o Gestor do Sistema altera. O prazo conta em dias corridos desde a abertura; campo vazio remove o prazo.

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
| Emitir senha temporária aleatória (7 dias, troca obrigatória no primeiro acesso) | Quem tem `usuarios.gerenciar` | `emitirSenhaTemporaria` |
| Registrar entrega do comunicado com a senha | Quem tem `usuarios.gerenciar` | `registrarEntregaSenha` |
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

## Primeiro acesso do morador (senha temporária)
1. A administração gera a senha temporária para o morador. O sistema mostra a senha uma única vez.
2. Imprima o comunicado com a senha e entregue no envelope individual na sala de encomendas. O sistema registra a entrega.
3. No primeiro acesso, o morador entra com a senha temporária e é levado a criar a própria senha (mínimo 12 caracteres).
4. A senha temporária vale 7 dias. Depois disso, a administração deve emitir uma nova.

## Cabeçalho
Quando alguém está logado, o topo mostra o e-mail da conta e o botão **Sair**. O botão encerra a sessão atual.

## Documentos anexados
Os documentos de mudança são guardados cifrados no banco. A chave `MEUNIER_CHAVE_CIFRA` deve ser guardada com segurança: sem ela, os arquivos não podem ser lidos.

## Biblioteca de documentos (administração)
- Categorias: Estatuto e Regulamentos, Assembleias, Transparência, Formulários, Obras e Engenharia, Meio Ambiente, Manuais e Orientações, Memória Golden Park.
- Cada documento tem versões. Enviar uma nova versão não apaga a anterior.
- Publicação exige **outro administrador**: quem enviou a versão não pode publicá-la. Ao publicar, a versão anterior fica arquivada.
- Arquivos aceitos: PDF, JPEG, PNG ou WebP, até 20 MB. Ficam cifrados no banco.
- Não há prazo de retenção: nenhum documento é apagado automaticamente.
- Telas de envio, aprovação e download ainda serão concluídas nesta fase.
- Tela: menu do administrador → Biblioteca de documentos (`/admin/biblioteca`). Quem envia uma versão vê "Aguardando aprovação"; outro administrador vê o botão "Publicar esta versão".

## Unidades: importação e documentos por setor
- Importação (`/admin/unidades/importar`): colunas `identificador;tipo;agrupamento;numero;logradouro;empreendimento;situacao`. Quadra vai em `agrupamento`, endereço em `logradouro`.
- Cada unidade tem três espaços de documentos: **administrativo**, **obras** e **jurídico** (`/admin/unidades/<id>/documentos`).
- Cada setor tem a sua permissão (`documentos_unidade.administrativo`, `.obras`, `.juridico`). Quem não tem a permissão não vê nem baixa os documentos daquele setor.
- Arquivos: PDF, JPEG, PNG ou WebP, até 20 MB, cifrados. Nada é apagado automaticamente.

## Pessoas e permissões (administração)
- Tela: `/admin/usuarios`. Só quem tem `usuarios.ver` vê a lista; `usuarios.gerenciar` permite cadastrar e alterar papéis.
- Cadastrar pessoa: informe nome, e-mail e os papéis. Se o e-mail não tiver conta, a conta é criada com uma **senha temporária**, mostrada uma única vez. Anote e entregue à pessoa; ela troca a senha no primeiro acesso.
- Se o e-mail já tiver conta, a pessoa é apenas adicionada à organização.
- O administrador não pode remover o próprio papel de administrador.
- Papéis que geram conflito de segregação de funções são recusados pelo banco.

## Situação temporária
- Verificação em duas etapas (MFA) e aprovação de publicação por outra pessoa estão **desligadas** por decisão da administração. Isso reduz a proteção das contas administrativas: reativar antes de inserir dados reais.

## Ficha da unidade (tela única)

Em /admin/unidades, escolha a quadra e o lote no seletor "Abrir unidade" e clique em "Abrir ficha". Em /admin/unidades/[id] fica tudo sobre a unidade:

- **Endereço e dados da unidade:** rua, número e CEP, além de empreendimento e situação. A unidade (quadra e lote) é fixa e não pode ser alterada, para não errar a unidade. Não há campos de bairro, cidade ou complemento, porque a associação já é o endereço.
- **Moradores e vínculos:** atuais e encerrados, com datas.
- **Ficha da unidade:** itens validados por outra pessoa e pedidos de saída.
- **Histórico de alterações:** cada campo alterado, com o valor anterior, o novo, quem alterou e quando. O histórico não pode ser apagado.
- **Documentos por setor:** link para a área de documentos.

Só a administração edita dados da unidade, anexa e consulta documentos por setor. O morador não edita dados, não anexa e não exclui documentos. Isso evita fraude. Documentos não podem ser apagados pelo sistema. O morador pode apenas pedir a saída da ficha, que a administração valida.

O número da casa pode ficar em branco. Quando o morador informar, a administração preenche na própria ficha.

## Cadastro de morador da unidade

Na ficha da unidade, escolha o tipo **Morador**. O **CPF** vem primeiro: é conferido na hora e não pode repetir o cadastro ativo na mesma unidade. Um proprietário pode ter cadastro em mais de uma unidade: nesse caso o sistema salva e mostra um aviso com as outras unidades. Depois preencha nome, telefone, **data de nascimento**, **sexo** e o papel na unidade: **responsável**, **inquilino** ou **dependente**. Esse cadastro não dá acesso ao sistema. O CPF é mostrado só mascarado (`***.***.***-XX`).

Quando outra pessoa da administração aceita o cadastro, o sistema preenche a ficha da unidade sozinho:
- Responsável: vira item "Responsável" (nome e telefone).
- Inquilino: vira item "Inquilino" (nome e telefone).
- Dependente: vira item "Dependente" (nome).

Não há datas de entrada ou saída no cadastro do morador.

## Ciclo de ocupação da unidade

- **Abre:** quando a administração aceita o cadastro de um responsável ou inquilino e a unidade não tem ocupação aberta.
- **Dependentes:** entram na ocupação aberta. Se a unidade não tiver ocupação aberta, o dependente abre a ocupação e, se ficar sozinho, vira o responsável.
- **Proprietário:** é o nome que consta na matrícula do imóvel, informado no cadastro da unidade ou no pedido de mudança. É uma condição à parte do papel de moradia: pode morar (como responsável ou dependente) ou não morar ("não mora"). Inquilino não pode ser proprietário, e quem mora como proprietário e como responsável não pode ser dependente nem inquilino. Proprietário que não mora não abre nem entra em ciclo.
- **Responsável é quem mora:** em cada momento, o responsável é o morador que está na unidade, nesta ordem: responsável morador, inquilino, dependente sozinho. Se não mora ninguém, o responsável volta ao proprietário da matrícula. Cada troca fica no histórico com o motivo.
- **Morador responsável aceito:** substitui o proprietário provisório sem comunicado de saída.
- **Saída:** o comunicado de saída encerra o cadastro de quem sai. Se a unidade ficar sem morador e sem proprietário cadastrado, a saída é recusada.
- **Fecha:** o ciclo fecha quando não resta nenhum responsável, inquilino ou dependente aberto nele. Pet, veículo e demais itens não mudam o responsável.
- **Histórico:** a ficha da unidade mostra todos os ciclos, com os itens de cada um. Uma nova entrada na unidade ocupada não abre ciclo novo.

## Moradores no condomínio (estatísticas)

Na página Unidades, o bloco "Moradores no condomínio" mostra total de moradores, idade média, homens, mulheres, outros ou não informado e crianças (menores de 12 anos). Conta só moradores validados em ocupação aberta. Não mostra nomes nem CPF.

## Autorização de mudança (pedido público em etapas)

1. **Pedido:** a pessoa informa nome, CPF, e-mail, telefone (opcional), unidade e data prevista. Não precisa de login e não envia documentos nesta etapa.
2. **Código no e-mail:** um código de 6 dígitos vale 15 minutos e tem 5 tentativas. Se o e-mail não puder ser enviado, o pedido não é criado.
3. **Pré-requisitos da unidade:** Documento de posse, interfone solicitado, limpeza do lote de apoio, limpeza da rua, jardinagem e cadastro no sistema de portaria (morador, dependentes e veículos com placa). Cada item é registrado por unidade, com a data de realização. O cadastro na portaria é aceito só pela administração, depois de lançado o cadastro do morador; o Setor de Obras apenas vê se está pendente. A aprovação só sai com os seis itens registrados.
3. **Sem etapa de contato:** depois de confirmar o e-mail, os documentos são liberados de imediato. A administração entra em contato pelo WhatsApp, se preciso, no envio dos documentos.
4. **Documentos:** a pessoa anexa os documentos (etapa a ser ligada ao link seguro).
5. **Análise e decisão:** como antes (ver os requisitos de aprovação acima).

O CPF fica guardado cifrado e aparece na fila só com os 2 últimos dígitos.

## Administradora: posse e aluguel

- Em **Posse e aluguel** aparecem os pedidos abertos de proprietário e de inquilino, com o nome do contrato enviado.
- **Aceitar posse:** registra que o documento foi conferido. Pode ter uma observação interna.
- **Reprovar:** exige motivo. O solicitante recebe um e-mail com o motivo e a orientação para reenviar.
- A decisão não aprova a mudança. A aprovação continua com o Setor de Obras.
- Cada verificação fica registrada; vale a última.

## Setor de Obras (aprovação digital)

O carimbo do Setor de Obras foi substituído pela aprovação digital. Só a conta do perfil **Setor de Obras** aprova a autorização de mudança. A administração analisa os pré-requisitos e pode recusar, mas não aprova. O pedido informa se a pessoa é **proprietária** ou **inquilina**. A aprovação exige: documento de identidade anexado, a condição informada, o contrato correspondente (inquilino: **contrato de aluguel**; proprietário: **contrato de compra e venda**), saída anterior validada. O PDF da decisão é a autorização oficial.

## Candidato a morador (conta e acompanhamento)

- **Criar conta:** a pessoa informa o e-mail do pedido, recebe um código de 6 dígitos por e-mail (vale 15 minutos) e define nome e senha. Não há MFA; a conta é de candidato.
- **Entrar:** em `/acompanhamento`, com e-mail e senha. A conta vale por **30 dias** a partir do cadastro. Depois disso, o acesso é recusado.
- **Acompanhar:** a pessoa vê a linha do tempo do próprio pedido, somente leitura.
- **Virar morador:** quando o Setor de Obras aprova a autorização de mudança, a conta de candidato passa a ser de morador, na mesma organização. A troca fica registrada na auditoria. A ligação com a unidade continua pelo cadastro da administração.

## Avisos por e-mail (setores)

- Novo pedido de mudança: aviso ao endereço da administração (variável `MEUNIER_EMAIL_ADMIN`).
- Contato confirmado: aviso ao endereço do Setor de Obras (variável `MEUNIER_EMAIL_OBRAS`).

Os avisos trazem só o protocolo e a unidade, sem nome nem CPF. Se o envio falhar, a ação continua e o pedido aparece normalmente na fila de serviços online.


## Perfil dos moradores
- A tela Unidades abre com um dashboard: total, idade média e barras por sexo e por faixa etária, com quantidade e percentual.
Em **Unidades**, abra **Ver detalhes por quadra e pendências de cadastro**. A tela mostra só totais: idade, sexo e quadra. Traz também os cadastros incompletos e as unidades sem morador cadastrado, com link para a ficha. Quadras com menos de 5 cadastros não são detalhadas. Os números são do Meunier, e não do Sentinel; quem está cadastrado em duas unidades conta duas vezes.

## FAQ do morador
- Fica no último cartão do início do portal. O morador toca na pergunta para ver a resposta.
- Entram só dúvidas comuns a qualquer morador, sem nomes nem unidades. Para mudar um texto, é preciso atualizar o sistema (`src/site/faq.ts`).
- A caixa de busca no topo do portal encontra a resposta pelas palavras digitadas.

## Contratos
No cadastro, o campo **Vencimento** pode ficar em branco: o sistema lê a data no PDF. Confira sempre no documento. PDF apenas digitalizado (foto ou scanner sem texto) não é lido; informe a data.
