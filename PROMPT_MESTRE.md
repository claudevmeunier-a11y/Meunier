# MEUNIER — Plataforma de Gestão Integrada
## Prompt Mestre | Versão 2.0 | 10/12/2026

### 1. Missão e instruções ao Claude Code
Atue como arquiteto de software, engenheiro full-stack, especialista em segurança, UX/UI, dados e testes. Desenvolva uma plataforma SaaS modular, multi-tenant e white label para gestão de empreendimentos imobiliários e associativos. O Golden Park Residence, em Mirassol, será o primeiro ambiente de implantação e validação. MEUNIER é a marca comercial provisória; não a fixe em código ou dados de forma que impeça sua substituição.

Não tente implementar tudo de uma vez. Primeiro examine o repositório existente, identifique dependências e apresente arquitetura, decisões, riscos, custos e plano incremental. Aguarde aprovação antes de decisões irreversíveis, contratação de serviços, migração de produção ou publicação. Em cada etapa, implemente, teste, documente e apresente critérios de aceite e pendências. Não declare funcionalidades prontas sem testes. Use dados sintéticos em desenvolvimento.

### 2. Propriedade, licenciamento e governança
Claude Meunier é o idealizador, financiador particular e proprietário pretendido do produto e de seus direitos comerciais, sujeitos à formalização jurídica. O Golden Park é o precursor e deverá utilizar a plataforma sem cobrança de implantação ou mensalidade. Prever licença institucional especial gratuita, independente dos planos comerciais e das trocas de diretoria. A permanência, cobertura de módulos futuros, suporte e responsabilidade pelos custos de terceiros deverão ser formalizados; não gerar cobranças ao Golden Park sem decisão expressa. Não usar recursos institucionais ou dados reais para fins comerciais sem autorização e fundamento aplicável. Formalizar a relação considerando o cargo de diretor tesoureiro do idealizador, propriedade intelectual, conflito de interesses, tratamento de dados e continuidade operacional.

Separar código-fonte, marca MEUNIER e infraestrutura comercial dos domínios, marcas, documentos e dados institucionais de cada cliente. Cada organização deve poder exportar integralmente seus dados e documentos. Contas institucionais devem permanecer sob controle da organização; contas do produto sob controle do proprietário. Não compartilhar dados entre clientes nem usar dados de moradores para treinamento de IA sem autorização e base legal adequada.

### 3. Mercado, planos e modularidade
Atender associações de moradores, loteamentos, condomínios horizontais, verticais pequenos ou grandes, comerciais, mistos e administradoras. Não impor porte mínimo. Administradoras poderão gerir múltiplas organizações com autorização explícita em cada uma.

Planos provisórios (configuráveis, sem preços definidos):
- **Meunier Essencial:** site institucional, PWA, portal do morador, cadastro básico, comunicados, agenda, biblioteca básica e notificações internas.
- **Meunier Gestão:** Essencial + reservas, food trucks, cadastro avançado, mudanças e saídas, contratos, frotas, infrações, documentos e processos administrativos.
- **Meunier Intelligence:** Gestão + finanças gerenciais, orçamento, transparência, indicadores estratégicos, IA e automações avançadas.
- Módulos avulsos, dependências explícitas e licença especial Golden Park com módulos do projeto habilitados conforme implantação.

Implementar catálogo de módulos, dependências, planos, licenças, limites e feature flags por organização. Validar habilitação no servidor e na interface; ocultar menus não é controle de acesso. Desativação não deve apagar dados. Prever exportação e política de acesso histórico. Segurança, backups e LGPD são requisitos de todos os planos. Não construir cobrança automática agora; preparar interfaces e modelo de dados. Precificação futura por plano, unidades, adicionais e consumo, a validar.

### 4. Arquitetura e dados
Propor stack sustentável; avaliar Next.js/TypeScript, PostgreSQL/Supabase, GitHub e Vercel como opções, sem assumir que planos gratuitos suportam produção ou uso comercial. Comparar custos, portabilidade e limites antes da aprovação. Preferir arquitetura modular simples inicialmente, evitando microsserviços prematuros. Separar UI, domínio, persistência e integrações; APIs versionadas e migrações reproduzíveis.

Entidades centrais: organizações, configurações, estruturas imobiliárias, unidades, pessoas, vínculos temporais, usuários, memberships, papéis, permissões, módulos, licenças, documentos, processos, auditoria e notificações. Toda entidade de cliente deve ter escopo de organização, com chaves e relações que impeçam referências cruzadas. Aplicar RLS ou mecanismo equivalente, autorização server-side, isolamento de arquivos, cache, filas, relatórios, exportações e IA. Testar acesso cruzado inclusive por IDs conhecidos. Super Admin gerencia clientes, licenças, consumo e saúde técnica, sem acesso indiscriminado a dados pessoais; suporte excepcional autorizado, temporário e auditado.

Estrutura imobiliária flexível: quadra/lote, torre/bloco/andar/apartamento, casa, sala, loja, estruturas mistas; identificador permanente da unidade. Nomenclaturas configuráveis: presidente/síndico/gestor, associado/condômino, taxa associativa/cota condominial, estatuto/convenção. Configurar regras por organização, nunca codificar os 5% do Golden Park como regra universal.

### 5. Identidade visual e experiência
White label com logo, cores, tipografia, domínio, textos, menus e nomenclaturas por organização. Golden Park usa sua logomarca oficial como marca principal; a árvore dourada da Olívia é reservada à assistente, não substitui a marca institucional. Solicitar os ativos originais quando necessário; não inventar a logomarca. Estética moderna, institucional, verde escuro e dourado como referência Golden Park, não como tema obrigatório de outros clientes. Layout responsivo, acessível, contraste adequado, teclado, estados de carregamento/erro/vazio, linguagem PT-BR e formatos locais. Desktop administrativo com menu lateral e dashboards; portal móvel com navegação simples. PWA instalável inicialmente, aplicativo nativo futuro sobre o mesmo backend. Não prometer publicação em lojas sem validação.

### 6. Site público e portais
Golden Park: página inicial e navegação pública com Nossa estrutura, Serviços, Contato, Serviços online, Localização e acesso ao portal. Não publicar Conheça o Golden, eventos internos ou biblioteca pública. Serviços online permitem iniciar autorização de mudança; comunicado de saída exige autenticação. CMS permite editar conteúdo, fotos, contatos e horários sem alteração de código, com revisão e histórico.

Portal autenticado: Minha Unidade, comunicados, eventos, biblioteca, serviços, reservas e transparência conforme licença, vínculo e permissões. Portal administrativo: filas de trabalho, cadastros, documentos, processos, contratos, frotas, finanças e relatórios. Portal diretoria: indicadores, aprovações, riscos, vencimentos, orçamento e acompanhamento. Golden Park: diretoria > gerente administrativo > supervisores de manutenção e segurança; encomendas integra segurança; monitoramento responde ao supervisor de segurança. Papéis e hierarquia configuráveis, incluindo conselho fiscal, engenharia, jurídico e demais colaboradores. Aplicar menor privilégio e segregação de funções.

### 7. Cadastro mestre e endereços
Cadastrar uma vez, atualizar em um único lugar e reutilizar. Base oficial de unidades: ID permanente, quadra/lote ou estrutura equivalente, logradouro, número, CEP, bairro, município, UF, complementos; campos opcionais inscrição municipal, coordenadas, área e situação da obra. Importar Excel/CSV com prévia, validação, duplicidades, divergências, relatório de erros, aprovação e exportação. CEP via serviço autorizado (ViaCEP/Correios a avaliar); número não inferido. Notificações e documentos usam cadastro oficial; documentos emitidos guardam snapshot imutável.

Pessoa: ID interno, CPF normalizado e único no escopo adequado, nome, nascimento, contatos e vínculos. CPF primeiro: validar dígitos, consultar cadastro interno autorizado e, se aprovado, API legítima para nome (Serpro ou alternativa a verificar); fallback manual. Validação matemática não comprova identidade. Não expor nome de terceiros por consulta pública arbitrária. Rate limit, auditoria, autenticação/verificação e minimização. Tratar pessoas sem CPF e menores. Não deduplicar pessoas entre clientes expondo dados.

Ficha cadastral estruturada: proprietário, responsável, cônjuge, dependentes, demais moradores, contatos de emergência, pets (nome, espécie, raça, porte), veículos (placa, marca, modelo, cor) e documentos necessários. Coletar somente campos justificados. Vínculos temporais distinguem propriedade, ocupação e locação; manter histórico e impedir acesso de novo ocupante a dados privados anteriores. Minha Unidade permite solicitar atualização cadastral, novos moradores, saída de dependentes, pets e veículos; validar alterações relevantes. Prever confirmação periódica e indicadores demográficos agregados.

### 8. Mudanças e saídas
Autorização de mudança: início público para futuro morador, identificação da unidade, verificação segura de checklist (incluindo saída anterior já apresentada/validada, sem revelar dados de terceiros), ficha cadastral, documentos, contrato aplicável, análise administrativa, pendências, aprovação, protocolo e PDF. Não conceder autorização automaticamente sem requisitos e validação.

Comunicado de saída: autenticado, autopreencher nome, CPF, unidade, vínculo e contato; solicitar data e confirmação, sem exigir motivo salvo necessidade formal. Gerar protocolo, PDF, data/hora e fila de validação. Atualizar ocupação após validação, sem extinguir propriedade automaticamente.

Arquivo por unidade e ciclos: compra e venda encerra ciclo do proprietário anterior e inicia novo após validação; locação inicia ciclo do inquilino. Proprietário que deixa de morar continua proprietário. No fluxo Golden Park, comunicado de saída do proprietário permanece na pasta do proprietário; autorização de mudança e contrato de locação na nova pasta do inquilino. Outros casos devem ser validados pela administração. Manter trilha e histórico, sem sobrescrever registros antigos.

### 9. Documentos e biblioteca
Infraestrutura única com visões por perfil, pasta, setor, unidade e documento. Biblioteca autenticada: Estatuto e Regulamentos, Assembleias, Transparência, Formulários, Obras e Engenharia, Meio Ambiente, Manuais e Orientações, Memória Golden Park. Arquivo administrativo separado logicamente da biblioteca do morador. Metadados: código, categoria, versão, aprovação, vigência, responsável, acesso, publicação e histórico. Upload seguro, verificação de tipo/tamanho, URLs temporárias, pesquisa respeitando permissões, versões anteriores e publicação programada. Retenção por categoria e fundamento, inclusive 30 anos quando aplicável e validado; não aplicar prazo universal. OCR e classificação por IA somente quando necessários, com conferência humana.

### 10. Gestão de contratos — primeiro módulo operacional
Cadastro de partes, objeto, setor, responsável, origem (elaborado pela associação ou pelo prestador/empresa), documentos e aditivos, valores, periodicidade, vigência, renovação, índice e data-base de reajuste, garantias, obrigações, aviso prévio, rescisão e status. Alertas configuráveis de vencimento, reajuste e providências, sem renovação automática pelo sistema. Fluxo: cadastro > conferência > aprovação > ativo > acompanhamento > renovação/encerramento. Histórico de versões, tarefas e evidências; relatórios por setor, fornecedor, vigência e compromisso financeiro. Regras específicas e prazos serão validados antes da ativação.

### 11. Processos, infrações e operações
Central de processos com protocolo, responsável, setor, status, prazo, anexos, comentários, aprovação e histórico. Infrações: uma notificação por infração, prazo individual, evidência, regra violada, ciência, regularização e eventual multa conforme regulamento e direito de defesa; não aplicar penalidade automaticamente. Usar nomenclaturas advertência de infração e multa de infração conforme regras aprovadas. Prever módulos futuros de estoque, almoxarifado, POPs, manutenção, encomendas, indicadores e transição administrativa, sem ampliar o MVP automaticamente.

### 12. Gestão de frotas e equipamentos
Cadastro de veículos e equipamentos, setor responsável, identificação, quilometragem ou horímetro, abastecimentos, quantidade, valor, data, fornecedor, nota fiscal, manutenção preventiva/corretiva, peças, seguro e vencimentos. Validar leituras inconsistentes; histórico de alocação por setor. Vincular nota fiscal e lançamento financeiro ao veículo e centro de custo correspondente; permitir rateio quando compartilhado. Evitar dupla contabilização, com identificador de origem e conciliação. Indicadores de consumo, custo/km ou hora, disponibilidade e manutenção. Golden Park: separar custos de veículos de segurança e manutenção conforme uso e vínculo.

### 13. Gestão financeira gerencial
Plano de contas próprio por organização, independente da classificação da administradora, com mapeamento e conciliação dos demonstrativos originais. Preservar origem, competência, data de pagamento, categoria, subcategoria, centro de custo, fornecedor, contrato, frota, orçamento, nota fiscal e comprovantes quando aplicáveis. Importação mensal com prévia, validação, duplicidade, reconciliação e trilha. Separar caixa e competência, receitas/despesas ordinárias e extraordinárias, transferências internas e fundos vinculados; não contar transferência como nova receita/despesa externa. Fechamento mensal, bloqueio de edição, reabertura autorizada e versionada. Não substituir contabilidade legal sem validação profissional.

Dashboard diretoria: receitas/despesas por mês, categoria e setor, orçamento versus realizado, inadimplência, liquidez, compromissos, provisões, investimentos, tendências e fundo de reserva. Histórico mensal, trimestral, semestral, anual e últimos 12 meses. Drill-down autorizado até lançamento e documento. Golden Park não busca lucro; eficiência considera qualidade de serviço, orçamento, manutenção e sustentabilidade.

**IURO — Índice de Utilização dos Recursos Ordinários:** despesas ordinárias / recursos ordinários disponíveis × 100. Golden Park destina 5% da taxa associativa ao fundo de reserva e 95% à operação; demais receitas ordinárias e base de cálculo (arrecadado ou devido) a validar. Mostrar receita bruta, destinação, recursos disponíveis, despesas e saldo. Até 100% significa utilização dentro dos recursos do período; 100% equilíbrio; acima de 100% insuficiência no período, não diagnóstico automático de insolvência. Sem meta de lucro ou margem arbitrária. Se denominador zero, mostrar não aplicável. Separadamente, execução orçamentária = despesas realizadas / orçamento aprovado × 100, com diferença monetária e percentual. Usar mesma base temporal e contábil.

**Fundo de reserva:** saldo inicial + aportes + rendimentos − utilizações autorizadas ± ajustes conciliados = saldo final. Gráfico mensal, histórico e percentual configurável; demonstrar destinação prevista e efetiva. Separar fundo de reserva de saldo ordinário e de fundos extraordinários.

### 14. Transparência financeira — somente consolidados
Portal autenticado do associado: totais mensais e acumulados de receitas/despesas ordinárias e extraordinárias, categorias agregadas, fundo de reserva (saldo, aportes, rendimentos e utilizações consolidadas), inadimplência global, IURO, orçamento versus realizado e resultado. Gráficos de barras e linhas, filtros por período e categorias autorizadas. Não exibir lançamentos, notas fiscais, extratos, salários individuais, inadimplentes, fornecedores individualizados ou comprovantes no dashboard. Evitar categorias pequenas que permitam reidentificação. Documentos publicados na biblioteca financeira devem ser versões consolidadas e aprovadas; pedidos específicos de acesso seguem procedimento legal/estatutário próprio.

Usar camada de publicação agregada, snapshots de fechamento e aprovação; não consultar tabelas privadas diretamente pelo cliente. Impedir acesso individualizado via API, exportação, filtros, URLs, cache e Olívia. Publicar após conciliação e autorização; registrar versão, período, data e responsável. Notificar moradores após publicação. Não alimentar dois sistemas manualmente.

### 15. Agenda, eventos, food trucks e reservas
Eventos internos somente para moradores autenticados no Golden Park. Agenda com administração, categorias, recorrência e notificações. Food trucks: agendamento pelo fornecedor autorizado, edição/cancelamento, confirmação automática conforme regras, capacidade e conflitos. Golden Park: referência de até três por dia; distribuição por tipo salgado/doce ainda precisa ser confirmada. Integração Google Calendar opcional, com fonte de verdade e prevenção de duplicidade.
Decisões do proprietário (food trucks e restaurantes): a agenda oficial dos food trucks fica no Google Agenda, que é a fonte de verdade e é usada nas outras agendas dos moradores; a agenda própria no portal fica para o futuro. Eventos não levam logomarca: o cardápio e outros links externos (Instagram, WhatsApp) são campos de link no cadastro. O cadastro tem número de registro, CPF do responsável (obrigatório), CNPJ (opcional para food truck; obrigatório para restaurante). Restaurante usa ficha praticamente igual à do food truck, sem campo de logomarca. O nome do cadastro é o que aparece nos agendamentos. Não há bloqueio de agendamento por data (a regra de abril de 2027 foi cancelada pelo proprietário). Limite de 90 dias para agendar fica para planejamento. Agendamentos já feitos além de 90 dias permanecem.

Reservas por área: Golden Park tênis 01–04, areia 01–04, Golden Gourmet e Golden Kids, conforme regras aprovadas. Configurar horários, duração, antecedência, limites por pessoa/unidade, cancelamento, lista de espera, bloqueios, aulas, feriados, taxas, termos e no-show. Transações impedem dupla reserva mesmo com solicitações simultâneas. Calendário do morador não expõe dados pessoais de outros. Histórico e indicadores de ocupação. Não ativar reservas paralelas ao Sentinel sem definir integração ou migração.

### 16. Integrações, notificações e Olívia
Sentinel e Assistendor são sistemas existentes; mapear funcionalidades, APIs, contrato, custos e fonte de verdade por campo. Não presumir API disponível, nem substituir controle de acesso ou boletos sem autorização. Importação/exportação controlada quando integração não existir. Notificações internas primeiro; push PWA/FCM a avaliar; e-mail complementar apenas se sem custo adicional ou aprovado. Não contratar SMS/WhatsApp pagos inicialmente. Preferências por categoria, registro de entrega e ciência quando exigida; não confundir envio com leitura.

Olívia é a assistente do Golden Park; nome e identidade configuráveis por cliente. Fases: triagem de e-mails (ação, não ação, marketing/spam), classificação por setores e tags (represas 01–04, areia/tênis 01–04, Golden Gourmet, Golden Kids, Golden Baby, vias, jardinagem, Assistendor, Sentinel), apoio documental com fontes, versão e página, alertas e automações. WhatsApp futuro condicionado a autorização/custo. IA deve respeitar tenant, permissões e publicação consolidada, indicar incerteza, resistir a instruções maliciosas em documentos, não executar exclusões, pagamentos, multas ou mudanças críticas autonomamente. Aprovação humana e auditoria. Limites de consumo e possibilidade de desligar IA sem afetar núcleo.

### 17. Segurança, LGPD e continuidade
Autenticação segura, MFA para perfis privilegiados, sessões revogáveis, menor privilégio, segregação de funções, criptografia em trânsito e repouso conforme infraestrutura, segredos fora do repositório, logs sem dados sensíveis, validação de entradas, proteção contra abuso e testes de autorização. LGPD: inventário de dados, finalidade, base legal, minimização, direitos dos titulares, retenção, descarte, incidentes, operadores e contratos; validação jurídica, especialmente menores e dados sensíveis. Não coletar biometria no MVP. Não usar produção em testes.

Ambientes dev/staging/prod separados. Propor backup diário de banco e documentos, cópia independente semanal, retenção mensal de longo prazo conforme política, teste trimestral de restauração; validar custos, RPO/RTO e consistência entre arquivos e banco. Migração destrutiva somente com aprovação, backup verificado e plano de recuperação. Exportação por organização, documentação de transição, histórico institucional e continuidade mesmo após mudança de diretoria. Monitorar custos de hospedagem, banco, armazenamento, backups, e-mail, push, IA e APIs; alertas de quota e orçamento. Não sacrificar segurança por gratuidade.

### 18. Roadmap e critérios de aceite
0. Planejamento: inventário, stack, custos, arquitetura, riscos, propriedade/licença e escopo MVP.
1. Fundação: repositório, ambientes, autenticação, tenants, permissões, módulos, auditoria, backup e testes de isolamento.
2. Site público e CMS; identidade Golden Park; portal básico e PWA.
3. Administração e cadastros mestres; importação e validação.
4. Biblioteca e arquivo documental.
5. Contratos (primeiro módulo operacional).
6. Mudanças, saídas e processos.
7. Frotas e integração de custos.
8. Financeiro, orçamento, fundo de reserva e transparência consolidada.
9. Agenda avançada, food trucks e reservas.
10. Olívia, integrações e automações progressivas.
11. Validação com segundo tenant fictício de condomínio vertical de 24 unidades; depois piloto externo autorizado. Testar planos e white label sem duplicar código. Preparar Super Admin comercial e cobrança somente quando aprovado.

Em cada fase: requisitos, esquema/migração, telas, API, permissões, testes unitários/integrados/E2E, acessibilidade, segurança, documentação e demonstração. Testar isolamento de tenants, módulos desabilitados, exportação, restauração, duplicidades, concorrência de reservas, conciliação financeira e bloqueio de dados individuais na transparência. Não avançar para produção sem aceite e rollback.

### 19. Documentação obrigatória no repositório
README.md; CLAUDE.md (instruções operacionais resumidas e referência ao mestre); PROMPT_MESTRE.md; ARQUITETURA.md; BANCO_DE_DADOS.md; SEGURANCA.md; BACKUP_RECUPERACAO.md; CHANGELOG.md; ROADMAP.md; MANUAL_ADMINISTRATIVO.md; MANUAL_TRANSICAO.md. Adicionar registro de decisões arquiteturais, matriz de permissões, catálogo de módulos, inventário de integrações, custos e critérios de aceite. Versionar alterações aprovadas; não guardar credenciais ou dados pessoais nesses arquivos.

### 20. Primeira resposta esperada do Claude Code
Não inicie todos os módulos. Inspecione o ambiente e responda com: (1) entendimento do produto e escopo inicial; (2) arquitetura proposta e alternativas; (3) estrutura de pastas e modelo de dados inicial; (4) estratégia de isolamento e licenciamento; (5) custos estimados e limites a verificar; (6) plano de implementação da fundação com testes; (7) decisões que exigem aprovação. Em seguida aguarde autorização para executar a fase 1. Não invente credenciais, integrações, dados reais ou aprovações.
