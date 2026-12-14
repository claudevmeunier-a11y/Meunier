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
- **Verde institucional:** salvar, confirmar, enviar, aprovar, finalizar.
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

## 14. Fases de implementação (aguardam aprovação)
1. Tokens de tema e componentes base (cores, botões, status). **Em andamento:** tokens `--gp-*` e lista compacta `gp-rotulo-secao` / `gp-lista` / `gp-item` (ícone em caixa bege, título, descrição e seta), aplicados à navegação de Minha unidade. Aguarda aprovação.
2. Cabeçalho reutilizável.
3. Envio de documentos e acompanhamento (telas de referência).
4. Formulários de cadastro.
5. Aplicação progressiva aos demais módulos.
6. Validação de responsividade e acessibilidade, e conferência de funcionalidades.

## 15. Padrão de tela logada (regra obrigatória)
Toda tela depois do login segue o mesmo modelo da página de **Perfis e acessos** (`app/admin/usuarios`):
- Envolver a tela em `perfis-tela`, com título em `perfis-titulo` (h1, linha dourada e ícone).
- Cada bloco é uma `perfis-bloco` com cabeçalho `perfis-faixa` (ícone e título da seção).
- Conteúdo de formulários em `perfis-conteudo`; listas em `perfis-lista` / `perfis-linha` / `perfis-dados`; vazio em `perfis-vazio`.
- Mensagens de sucesso e erro em `perfis-aviso` (erro: `perfis-aviso-erro`), com `role="status"` ou `role="alert"`.
- Não criar classes ou cores soltas por página. Qualquer necessidade nova entra no `globals.css` como padrão reutilizável.
- Telas públicas (site institucional, entrada, acompanhamento de pedido) seguem o layout próprio do site.
- A página inicial logada (`/portal`) é a referência dos cartões de navegação.
