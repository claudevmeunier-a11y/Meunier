# Roadmap

| Fase | Escopo | Estado |
|---|---|---|
| 0 | Planejamento: inventário, stack, custos, arquitetura, riscos | Concluída (aprovada em 10/12/2026) |
| 1 | Fundação: repositório, ambientes, autenticação, tenants, permissões, módulos, auditoria, backup, testes de isolamento | **Aceita pelo proprietário em 10/12/2026** |
| 2 | Site público e CMS; identidade Golden Park; portal básico e PWA | **Em andamento: itens técnicos prontos. Faltam conteúdo oficial do Golden Park, decisão sobre CPF/documentos da ficha (base legal) e aceitação da Fase 2** |
| 3 | Administração e cadastros mestres; importação e validação | Pendente |
| 4 | Biblioteca e arquivo documental | Pendente |
| 5 | Contratos | Em andamento: cadastro com PDF, lista de vigentes e alertas prontos; falta aplicar a migração 0044 em produção |
| 6 | Mudanças, saídas e processos | Pendente |
| 7 | Frotas e integração de custos | Pendente |
| 8 | Financeiro, orçamento, fundo de reserva e transparência | Pendente |
| 9 | Agenda avançada, food trucks e reservas | Pendente (decisões de food truck registradas em PROMPT_MESTRE.md, item 15; agenda própria no portal fica para o futuro) |
| 10 | Olívia, integrações e automações | Pendente |
| 11 | Validação com segundo tenant fictício (condomínio de 24 unidades) e piloto externo | Pendente |

## Fase 2: progresso
- [x] Next.js instalado (sem custo)
- [x] Páginas públicas: início, estrutura, serviços, serviços online, localização, contato e portal (placeholder)
- [x] Logomarca Golden Park e árvore da Olívia (reservada à assistente)
- [x] Testes do menu e das exclusões exigidas pela spec
- [ ] Conteúdo oficial (textos, contatos, horários, fotos) — aguarda o proprietário
- [x] CMS (backend): rascunho, revisão, publicação e histórico, com separação de quem escreve e quem publica
- [x] Tela de edição do CMS (/entrar e /admin/conteudo), sem fotos
- [x] Site público lendo o conteúdo publicado do banco (MEUNIER_ORG_ID)
- [x] Fotos no CMS: envio com validação do tipo real (JPEG, PNG, WebP; até 3 MB), publicação por outra pessoa e galeria na página Nossa estrutura
- [x] MFA obrigatório para a administração do site (tela /admin/mfa; sem MFA verificado o acesso é bloqueado)
- [x] Portal do morador básico: login, comunicados publicados com revisão (módulo portal_morador)
- [x] Cadastro básico de unidades e vínculos temporais (proprietário, morador, locatário) com /admin/unidades
- [x] Minha unidade no portal (somente unidades vinculadas à própria pessoa)
- [x] Importação de unidades por CSV: prévia, validação, duplicidades e confirmação (Excel fica para depois; salvar como CSV)
- [ ] Ficha cadastral completa e solicitações de atualização pelo morador (próxima etapa)
- [x] Serviços online: comunicado de saída (autenticado, com validação) e autorização de mudança (pedido público, sem aprovação automática)
- [x] Autorização de mudança: documentos anexados pelo futuro morador (protocolo + e-mail), checklist, aprovação só com identidade e saída anterior validada, e protocolo em PDF
- [x] Ficha cadastral da unidade: responsável, cônjuge, dependentes, moradores, contatos de emergência, pets e veículos; inclusão validada por outra pessoa; pedido de saída pelo morador
- [x] Decisão da autorização de mudança em PDF: emitida no momento da decisão, cópia imutável, com motivo e requisitos
- [ ] Coleta de CPF/RG e documentos da ficha (pendente: depende de base legal, LGPD)
- [x] PWA instalável (manifesto, ícones, service worker e aviso sem conexão; áreas autenticadas nunca ficam em cache)
- [ ] Serviços online (autorização de mudança)

## Critérios de aceite da Fase 1
- [x] Isolamento entre organizações, inclusive por IDs conhecidos
- [x] Módulos desabilitados ou sem licença não funcionam no servidor
- [x] Desativar módulo preserva dados
- [x] Autenticação com bloqueio, sessões revogáveis e MFA
- [x] Auditoria somente de inclusão
- [x] Segregação de funções no banco
- [x] Backup e restauração testados (base local)
- [x] Backup cifrado e rotina com retenção e verificação (testado)
- [ ] Armazenamento externo: Cloudflare R2 gratuito (conta a criar pelo proprietário)
- [ ] Envio automático do backup ao armazenamento externo
- [ ] Agendamento diário em produção
- [x] Repositório remoto no GitHub (privado, conta claudevmeunier-a11y)
- [x] CI executando `npm test` a cada alteração (verificado no GitHub Actions)
- [x] Pendências de segurança da Fase 1 resolvidas (ver SEGURANCA.md); restam as de produção
- [x] Revisão e aceite pelo proprietário (10/12/2026)

## Pendências técnicas da Fase 1
- [x] Limite de taxa por IP no login e proteção contra reuso de TOTP
- [x] Exportação completa dos dados da organização
- [x] Criação de papéis customizados pela organização
- [x] Backup cifrado com retenção e verificação
- [ ] Armazenamento externo (depende de escolha de local e aprovação de custo)

## Requisitos futuros: Gestor do Sistema
Módulo de governança tecnológica, com página principal Dashboard do Gestor do Sistema. Ainda não implementado. Ver [ARQUITETURA.md](docs/ARQUITETURA.md).

- [ ] Gestão de usuários, perfis e permissões.
- [ ] Gestão de módulos e funcionalidades.
- [ ] Configurações gerais, institucionais e identidade visual.
- [ ] Gestão de integrações, APIs e notificações.
- [ ] Parâmetros operacionais.
- [ ] Monitoramento de disponibilidade, erros e armazenamento.
- [ ] Logs de atividades e auditoria.
- [ ] Backups e restauração.
- [ ] Controle de versões e atualizações.
- [ ] Segurança e sessões de acesso.
- [ ] Ambientes de desenvolvimento, homologação e produção.
- [ ] Preparação para multi-tenant (isolamento de dados e identidades por condomínio ou associação).

## Pendências: Food Truck
- [ ] Fila de espera na página Agendar visita, quando a vaga do dia estiver ocupada. O serviço de fila já existe (`entrarNaFila`, `aceitarConvocacao`); falta a tela. Não implementar sem aprovação da parte 2 (confirmação).
