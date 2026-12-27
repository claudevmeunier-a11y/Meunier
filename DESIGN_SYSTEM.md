# Design System — Golden Park Ecolazer Residence

Diretriz visual única para toda a Plataforma de Gestão Integrada. Toda nova interface deve respeitar este arquivo.

## 1. Identidade visual
- Logomarca oficial (`public/marca/`). Nunca redesenhar, estilizar ou substituir.
- Cor principal: verde institucional. Complementar e destaque: dourado.
- Fundos: branco, bege suave, cinza-claro. Textos: preto, grafite ou verde-escuro.
- Bordas discretas e levemente arredondadas. Sombras leves, só quando necessárias.
- Evitar degradês excessivos, cores saturadas, ornamentos e efeitos decorativos.
- Ícones modernos e padronizados. Tipografia limpa e legível. Espaçamento equilibrado.

## 2. Cabeçalhos (componente reutilizável)
- Logomarca à esquerda; divisória vertical discreta em dourado.
- Título centralizado na área restante; subtítulo explicativo abaixo, quando necessário.
- Fundo claro com contorno dourado discreto.
- Sem árvores, fotos ou ilustrações decorativas em páginas operacionais.
- Não duplicar cabeçalhos, títulos ou logomarcas.

## 3. Formulários e campos
- Título claro, ícone quando pertinente e texto explicativo abaixo do título, quando necessário.
- Asterisco para campos obrigatórios. Altura e espaçamento padronizados.
- Mensagens de validação junto do campo.
- Preenchimento automático com dados já existentes, quando aplicável.
- Agrupar em cartões ou seções. Mostrar campos condicionais só quando pertinentes.

## 4. Envio de documentos (componente universal)
Cada campo de documento mostra: ícone, nome do documento, descrição dos aceitos, botão de anexar, formatos e limites, nome do arquivo anexado, visualização, substituição ou exclusão (conforme permissão), status individual e motivo da pendência.
- Seleção de arquivo, arrastar e soltar, e câmera do celular quando aplicável.
- Formatos, limites e critérios de validade configuráveis.
- Substituição individual sem afetar os demais arquivos aprovados.
- Regra do projeto: documentos da mudança só em **PDF digitalizado**, até **10 MB**.

## 5. Status (linguagem universal)
- **Verde:** concluído, aprovado, validado, regular, ativo.
- **Amarelo/dourado:** em andamento, em análise, aguardando conferência.
- **Cinza:** aguardando início, não iniciado, não aplicável, indisponível.
- **Vermelho:** reprovado, pendência, irregularidade, vencido, correção necessária.
- **Azul discreto:** orientações, informações complementares, avisos.
- Todo status tem texto, e ícone quando pertinente. Nunca depende só da cor.
- Documento anexado não é o mesmo que documento aprovado. Diferenciar sempre.

## 6. Acompanhamento de processos (linha do tempo)
- Numeração das etapas, linha de conexão, ícone, descrição e status de cada etapa.
- Destaque para a etapa atual; marcação das concluídas e das futuras.
- Data e hora da última atualização, quando pertinente.
- Número de etapas variável conforme o processo.
- Cartão de situação geral: dourado em análise; verde ao concluir; vermelho suave quando houver pendência que exija ação, com a orientação.
- Status sempre vindo dos dados reais, sem valores simulados em produção.

## 7. Botões
- **Dourado com texto escuro:** ação principal (salvar, confirmar, enviar, aprovar, agendar).
- **Branco com contorno:** voltar, cancelar, ações secundárias.
- **Vermelho:** excluir, reprovar, ações críticas.
- **Cinza:** indisponível.
- Nomes objetivos. Ações irreversíveis pedem confirmação.
- Habilitar ou desabilitar conforme regra de negócio e permissão.

## 8. Tabelas e listagens
Cabeçalho claro, linhas com separação discreta, pesquisa, filtros, ordenação, paginação, indicadores de status, menu de ações e exportação conforme permissão. Evitar excesso de cores.

## 9. Ficha da unidade
Organizada em cartões, abas e seções: identificação, dados cadastrais, proprietário atual, inquilino atual, moradores, documentação, situação cadastral e financeira, Setor de Obras, autorizações, comunicados, histórico de ocupação e de proprietários, ocorrências e movimentações.
- Respeitar a separação entre unidade, proprietário e inquilino, com seus ciclos e históricos.

## 10. Responsividade e acessibilidade
- Computador, notebook, tablet e celular. No celular, reorganizar os componentes; não apenas reduzir a tela.
- Contraste adequado, navegação por teclado, campos identificados, alvos de toque confortáveis.

## 11. Assistente Olívia (IA)
- Identidade da Olívia só em componentes de inteligência artificial. Nunca substitui a logomarca institucional.
- Diferenciar sempre: verificação preliminar pela IA, análise administrativa e aprovação pelo responsável.
- A IA nunca apresenta como aprovado um documento que ainda depende de validação humana.

## 12. Arquitetura
- Centralizar cores, tipografia, espaçamentos, bordas, sombras, ícones, cabeçalhos, cartões, formulários, campos, envio de documentos, botões, tabelas, abas, status, linha do tempo, modais, alertas, carregamento, estados vazios e mensagens.
- Usar variáveis de tema e tokens de design.
- Reutilizar a tecnologia já adotada. Sem novas dependências sem justificativa técnica.

## 13. Preservação
A parte visual não altera regras de negócio, fluxos de aprovação, estrutura do banco, relações entre cadastros, permissões, integrações, automações, validações, histórico ou segurança. Não criar etapas, campos obrigatórios ou regras de aprovação sem autorização. Preservar a privacidade dos documentos pessoais.

## 14. Fases de implementação (padronização)
Ordem aprovada. Cada fase só começa após aprovação da anterior.
1. **Documentação:** regras permanentes no `CLAUDE.md` e fases unificadas aqui. *Concluída.*
2. **Design System:** tokens centralizados (`--gp-*`, `--ds-*`), utilitários `perfis-*` para os estilos que estavam soltos nas páginas, componentes base. Estilos dinâmicos (dados vindos do banco, como altura de barra e cores escolhidas) ficam como estilo inline por necessidade funcional. *Em andamento.*
3. **Página piloto:** aplicar o padrão numa página e aprovar antes de espalhar.
4. **Dashboards e subpáginas:** aplicar aos módulos existentes, em blocos pequenos, com testes a cada bloco.
5. **Fichas, processos, documentos e tabelas:** padronizar formulários, tabelas, filtros e estados (vazio, erro, carregando).
6. **Responsividade e acessibilidade:** validar em celular, tablet e computador; contraste, foco e leitores de tela.
7. **Segurança e governança:** conferir permissões, auditoria e isolamento entre organizações.
8. **Validação final:** testes, regressões e documentação do resultado.

Critério de aceite visual: usa os componentes compartilhados; respeita tipografia, paleta e espaçamentos; sem cabeçalhos repetidos; estados de carregamento e erro; respeita permissões; sem regressão funcional.

## 15. Padrão de tela logada (regra obrigatória)
A referência visual aprovada pelo proprietário é o **Painel administrativo** (`app/admin/painel`): cores, faixas, cartões e botões seguem essa tela, pelos tokens `--ds-*`. A estrutura das telas segue a página de **Perfis e acessos** (`app/admin/usuarios`):
- Envolver a tela em `perfis-tela`, com título em `perfis-titulo` (h1 e ícone, sem linha).
- Cada bloco é uma `perfis-bloco` com cabeçalho `perfis-faixa` (ícone e título da seção).
- Conteúdo de formulários em `perfis-conteudo`; listas em `perfis-lista` / `perfis-linha` / `perfis-dados`; vazio em `perfis-vazio`.
- Mensagens de sucesso e erro em `perfis-aviso` (erro: `perfis-aviso-erro`), com `role="status"` ou `role="alert"`.
- Não criar classes ou cores soltas por página. Qualquer necessidade nova entra no `globals.css` como padrão reutilizável.
- Telas públicas (site institucional, entrada, acompanhamento de pedido) seguem o layout próprio do site.
- A página inicial logada (`/portal`) é a referência dos cartões de navegação.

## 16. Modo claro e escuro
- O tema escuro é gerado a partir de `app/globals.css`. Depois de mudar cores ou criar estilos, rodar `npm run tema-escuro` e versionar o resultado.
- Não usar cores em `style` nas páginas (exceto cores vindas do banco): elas não têm versão escura.

## 17. Superfície escura do Radar financeiro (variante autorizada)
- O Radar financeiro (`app/admin/tesouraria`) é a única tela com fundo escuro, e isso é proposital: ela se lê de uma vez, como painel de instrumentos, e não se preenche nem se edita. No branco das telas de trabalho, vinte números do mesmo peso competem entre si.
- A variante vale só ali. Nenhuma outra tela a herda, e nenhum módulo pode criar a sua sem nova autorização.
- Os estilos ficam em `src/site/radar.css`, todos atrás de tokens `--rf-*`, nunca cores soltas por página. As peças próprias ficam em `src/site/radar.tsx`.
- Os infográficos compartilhados leem `--ig-trilho`, `--ig-texto` e `--ig-suave`; dentro de `.rf` eles recebem a versão escura. Por isso os componentes de `src/site/infograficos.tsx` funcionam nas duas superfícies sem alteração.
- Como a tela já é escura, ela não muda com o tema do sistema. `npm run tema-escuro` não gera versão para `radar.css`.

## 18. Painel escuro em blocos (padrão aprovado em 25/12/2026)

Aprovado pelo dono para o Mapa de gestão e, nas fases seguintes, para as demais telas do sistema
(Administrativo, Food Truck, Morador e os próximos módulos). A primeira tela de cada setor passa a
abrir com o painel do setor, mostrando os números daquela ferramenta.

**A ideia.** Tudo o que importa fica à vista ao mesmo tempo. O usuário não precisa abrir um item
por vez para saber como as coisas estão: cada assunto é um bloco com os seus números, e o bloco
inteiro é o caminho para a tela do assunto.

**Como é feito.** Classes em `app/globals.css`, nunca estilo solto por página. As cores do padrão
são variáveis declaradas no contêiner (`--pm-ouro`, `--pm-ouro-forte`, `--pm-texto`, `--pm-fraco`),
para o padrão ser levado a outra tela sem copiar valor de cor.

| Papel | Classe |
| --- | --- |
| Contêiner escuro | `.painel-mapa` |
| Cabeçalho com nome e pílula de resumo | `.painel-mapa-topo`, `.painel-mapa-marca`, `.painel-mapa-pilula` |
| Grade que se ajusta sozinha | `.painel-mapa-grade` (`auto-fill`, mínimo 220px) |
| Bloco e o seu link | `.bloco`, `.bloco-link`, variantes `.bloco-ativo` / `.bloco-planejado` |
| Números do bloco | `.bloco-numeros`, `.bloco-numero` |

**Regras que acompanham o padrão.**

1. O estado vai **escrito** (`.bloco-estado`), nunca só pela cor: a tela precisa ser lida por quem
   não distingue dourado de cinza.
2. Bloco sem fonte de número mostra o resumo, **não um zero**. Zero parece indicador e seria falso
   (regra 11).
3. Bloco de assunto que ainda não tem tela **não vira link** para lugar nenhum.
4. Nada de valor de cor solto na página: use as variáveis do contêiner.
5. Depois de mexer em cores, rodar `npm run tema-escuro` e versionar o resultado.

## 19. Constelação dos setores (padrão aprovado em 26/12/2026)

Tela principal da Diretoria (`/diretoria/mapa`). O Golden Park no centro e os setores em volta,
ligados pelo que conversa entre si. O Administrativo continua com o painel em blocos (seção 18):
a Diretoria enxerga o conjunto, o Administrativo opera o dia a dia.

| Classe | Papel |
| --- | --- |
| `.cst` | Quadro escuro, mesmo fundo do painel em blocos |
| `.cst-largo` / `.cst-estreito` | Os dois arranjos do desenho: tela de trabalho e celular |
| `.cst-ponto`, `.cst-ativo` | O ponto do setor; dourado quando em operação |
| `.cst-alvo` | Alvo de toque invisível, bem maior que o ponto |
| `.cst-elo-vivo` / `.cst-elo` | Conversa que já existe / que virá |
| `.cst-de-<setor>` | Marca cada linha com os setores que ela liga, para o realce |

Regras:
1. O estado e o endereço de cada setor vêm de `estruturaDoMapa()`, nunca escritos na tela.
2. Só é desenhada como viva a ligação entre dois setores em operação, e cada uma traz o motivo.
3. Ao apontar um setor, a ligação prevista acende em tom apagado, nunca em dourado: em dourado ela
   passaria por conversa que já acontece.
4. O nome do setor clica junto com o ponto. É nele que a pessoa mira.
5. Onze nomes não cabem num telefone no arranjo em círculo: a tela estreita tem arranjo próprio,
   em duas colunas, conferido de 360 px para cima.
6. O realce é só CSS (`:has`). A tela não precisa de JavaScript.

## 20. Início operacional — piloto Administrativo (27/12/2026)

Proposta visual aprovada para implementação piloto em `/admin/painel`, no perfil operacional
com `gestao.mapa`. A aprovação de publicação e a expansão para as próximas telas são separadas.
Não substitui a constelação da Diretoria, o Radar financeiro, nem a grade do Gestor.

- Reaproveitar `EstruturaAdmin`, com logomarca oficial intacta; no piloto, cabeçalho verde
  institucional com linha dourada, sem duplicar o título, a navegação ou os controles da conta.
- Primeiro título Início, saudação e data de São Paulo; depois pendências acionáveis e agenda
  resumida de hoje/amanhã; abaixo, módulos liberados. Os setores previstos ficam recolhidos e
  sem links. Nenhuma caixa aponta para a própria tela.
- Usar `painel-inicio-*` como classes reutilizáveis no design system. Cores vêm dos tokens
  `--ds-*`, versão clara e escura gerada pelo processo existente. Cartões operacionais compactos,
  grade responsiva (dois por linha no celular), foco visível e texto legível sem depender de cor.
- Não inventar indicadores: números vêm dos serviços já autorizados; falha de leitura não equivale
  a zero. Os compromissos do resumo vêm das tabelas do sistema, com acesso à Agenda completa
  (incluindo as demais fontes existentes). Mostrar até dois por dia e acesso aos restantes.
- Exibir atalhos somente para telas liberadas e permissões efetivas; o servidor continua validando
  todos os destinos. Não alterar permissão, autenticação, histórico, integração, dados ou agente.
- Antes de expandir, validar em computador, tablet, celular a partir de 320 px, temas claro/escuro,
  teclado, estado vazio/erro, acesso autorizado, testes e homologação. Não publicar sem autorização
  expressa do proprietário.
