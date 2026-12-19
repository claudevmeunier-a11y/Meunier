# Segurança

## Controles implementados (Fase 1)
- **Isolamento entre organizações:** RLS com `FORCE`, chaves compostas e testes com IDs de outra organização (`tests/isolamento.test.ts`).
- **Falha fechada:** sem contexto de organização, nenhuma linha de cliente é visível.
- **Senhas:** scrypt (N=2^15, r=8, p=1), sal aleatório de 16 bytes, mínimo de 12 caracteres.
- **Bloqueio de conta:** 5 falhas bloqueiam por 15 minutos. Mensagem de erro genérica, sem revelar se a conta existe.
- **Sessões:** token aleatório de 256 bits; banco guarda somente o hash; validade de 8 horas; revogáveis.
- **MFA (TOTP RFC 6238):** segredo cifrado com AES-256-GCM; ativação só após código válido; login exige código quando ativo.
- **Segregação de funções:** pares conflitantes de permissão são bloqueados no banco.
- **Limites:** 5 falhas por conta (bloqueio de 15 min); 30 tentativas por IP em 15 min; máximo de 5 sessões ativas por usuário.
- **MFA sem reuso:** cada código TOTP vale uma única vez.
- **Troca de senha:** exige a senha atual e encerra todas as sessões.
- **Senha temporária:** gerada aleatoriamente (12 caracteres, sem letras ambíguas), guardada só como hash, válida por 7 dias, com troca obrigatória no primeiro acesso. Entrega registrada na auditoria.
- **Papéis customizados:** recusam permissões conflitantes; gatilho no banco revalida participantes ao acrescentar permissão.
- **Exportação:** completa da própria organização, sem senhas, MFA ou tokens; registrada na auditoria.
- **Módulos:** permissão de módulo só vale com o módulo ativo, verificada no servidor.
- **Auditoria:** eventos de login, falhas, MFA, participações, módulos e licenças. Somente inclusão.
- **Privilégio mínimo:** papéis de banco separados; super admin sem acesso a dados pessoais.
- **Segredos:** fora do repositório (`.env*` ignorado). Chave de cifra por variável de ambiente.

## Pendências de segurança (antes de produção)
Resolvidas na Fase 1: limite por IP, reuso de TOTP, revogação de sessões ao trocar senha, limite de 5 sessões, conflito ao alterar papel já atribuído.
- Trocar as senhas de desenvolvimento dos papéis de banco por segredos gerenciados.
- Renovação de sessão (hoje a sessão expira em 8 horas, sem renovação).
- Varredura de dependências e revisão de código de terceiros (`npm audit`) antes de produção.
- Desativar participante remove o acesso à organização, mas não encerra a sessão global do usuário. Quem tem outras participações continua logado. Avaliar encerramento de sessão por organização.
- Teste de penetração externo, após a Fase 2.
- Avaliar MFA opcional para contas de candidato, já que o login atual não exige segundo fator.
- Validação jurídica de LGPD (base legal, retenção, menores e dados sensíveis).

- **Administração do site:** sessão em cookie httpOnly, sameSite strict, 8 horas. MFA obrigatório: sem MFA verificado, a administração redireciona para ativação.
- **Decisão em PDF:** cópia gravada no momento da decisão, sem permissão de alteração ou exclusão no banco; baixa só para quem decide.
- **Ficha cadastral:** só campos necessários por categoria; inclusão e saída validadas por outra pessoa; novo ocupante não vê itens anteriores ao próprio vínculo.
- **Dados pessoais do morador (migração 0024):** CPF, data de nascimento e sexo são coletados pela administração, com base confirmada pela associação. O CPF é guardado cifrado (AES-256-GCM) em tabela própria, separada dos dados de ficha. Na tela aparece só mascarado (`***.***.***-XX`). Não há foto nem cópia de documento. A plataforma não lê essa tabela. Estatísticas (idade média, sexo e crianças) não mostram nomes nem CPF. Criança é menor de 12 anos. A revisão de LGPD deve ser concluída antes de uso com dados reais.
- **Candidato a morador (login sem MFA):** entrada com e-mail e senha, sem segundo fator, por decisão do proprietário. Os mesmos limites de falha e bloqueio se aplicam. A conta de candidato vale por 30 dias a partir do cadastro; depois disso o acesso é recusado e a sessão, revogada. Sessão só recebe acesso à tela de acompanhamento (permissão `mudanca.acompanhar`). Aprovada a mudança, a conta passa a ser de morador.
- **Documentos de mudança:** envio exige protocolo e o e-mail do pedido; tipo real conferido; máximo de 5 por pedido; aprovação bloqueada sem requisitos; PDF só para quem decide. Os arquivos são guardados cifrados (AES-256-GCM, chave `MEUNIER_CHAVE_CIFRA`, com IV aleatório e verificação de integridade). Pendente: limite de envios por IP e download dos documentos na administração (com registro de cada acesso).
- **Fotos:** só JPEG, PNG e WebP, conferidos pela assinatura do arquivo; a rota pública entrega apenas fotos publicadas.
- **Serviços online:** comunicado de saída exige login e vínculo próprio; validar nunca apaga a propriedade. Autorização de mudança é pública e nunca aprovada automaticamente. Pendente: limite de pedidos públicos contra abuso.
- **PWA:** o service worker não guarda em cache /admin, /portal, /entrar nem /api (testado).
- **Cadastro:** o morador só vê unidades com vínculo ativo dele. Encerrar vínculo mantém o histórico (sem apagar).
- **Portal do morador:** comunicados não publicados não aparecem para moradores; o módulo portal_morador precisa estar ativo e licenciado; o destino após login aceita só caminhos internos.
- **CMS:** quem escreve um bloco não pode publicá-lo (regra no servidor e restrição no banco). Versões antigas são arquivadas, nunca apagadas.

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

## Biblioteca de documentos
- Arquivos cifrados com AES-256-GCM, como os documentos de mudança.
- Tabelas com RLS e `FORCE`; toda operação roda com `comOrganizacao`.
- Permissões `biblioteca.ver`, `biblioteca.enviar` e `biblioteca.publicar` validadas no servidor (`exigir`), no módulo `documentos`.
- Aprovação em dupla: quem envia não publica. Downloads e publicações são auditados na mesma transação.

## Políticas temporárias (src/seguranca/politica.ts)
- **MFA desligado** (`MFA_ATIVO = false`): login e área administrativa não exigem código de duas etapas. Decisão da administração para ganhar tempo. Risco: contas administrativas protegidas só por senha. Reativar antes de usar dados reais.
- **Aprovação em dupla desligada** (`APROVACAO_EM_DUPLA = false`): quem escreve ou envia um conteúdo (site, fotos, comunicados e biblioteca) pode publicá-lo.
- Os testes das regras desligadas ficam marcados como `skipIf` e voltam a rodar ao reativar o valor.

## Cadastro da unidade
- Morador (perfil padrão) só tem `portal.acessar`. Não edita dados da unidade nem anexa ou baixa documentos de setor. Testado em `tests/historico_unidade.test.ts` e `tests/unidades_documentos.test.ts`.
- Não há função de exclusão de documento de unidade.

## Autorização de mudança (pedido público)
- Código de verificação enviado ao e-mail: vale 15 minutos, 5 tentativas, guardado só como hash, vinculado ao protocolo.
- Documentos só podem ser anexados depois do e-mail verificado (código enviado ao próprio e-mail).
- CPF do pedido guardado cifrado (migração 0025); na fila, só os 2 últimos dígitos.


## Cabeçalhos HTTP (next.config.mjs)
- Todas as respostas: Content-Security-Policy, X-Frame-Options DENY, X-Content-Type-Options nosniff, Referrer-Policy strict-origin-when-cross-origin, Permissions-Policy (câmera, microfone, localização e pagamento bloqueados) e HSTS de 2 anos com subdomínios. Cabeçalho `X-Powered-By` desligado.
- CSP libera só o necessário: mapa do Google (iframe em /localizacao), ViaCEP (busca de CEP no portal do food truck), worker do PDF.js (local). `script-src` mantém `'unsafe-inline'` por causa dos scripts de hidratação do Next; evolução futura: nonce.
- Áreas logadas (/admin, /portal, /entrar, /meu-perfil, /acompanhamento, /api): `X-Robots-Tag: noindex, nofollow` e `Cache-Control: no-store`.

## Links de ação do e-mail do Food Truck (19/12/2026)
- `/visita-food-truck/<token>`: token HMAC-SHA256 (chave derivada de `MEUNIER_CHAVE_CIFRA`) com organização, visita, ação e validade (hora limite do dia). Abrir a página não altera nada; a ação exige o clique no botão (POST). Página com `noindex`. Mostra só nome do food truck, data, horário e situação.
