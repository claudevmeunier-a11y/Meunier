# Preparação de produção — MEUNIER

Este documento prepara a publicação em produção. Nada foi contratado nem criado em serviço de terceiros. Cada item marcado como **decisão do proprietário** depende de autorização expressa antes de ser executado.

## 1. Decisões pendentes do proprietário

| # | Decisão | Opções | Custo estimado | Situação |
|---|---------|--------|----------------|----------|
| P-01 | Hospedagem da aplicação Next.js | Golden Park: Vercel Hobby (gratuito, uso não comercial, associação sem fins lucrativos). Demais clientes: a decidir | Golden Park: R$ 0. Outros clientes: a cotar | **Golden Park decidido**: Hobby. **Pendente**: hospedagem para novos clientes, a discutir quando houver a empresa e novas associações |
| P-02 | Banco PostgreSQL gerenciado | Supabase Pro ou outro com PostgreSQL 16 | Supabase Pro: US$ 25/mês por organização | **Decisão do proprietário** |
| P-03 | Domínio do site | Registrar novo ou usar existente | A cotar | **Decisão do proprietário** |
| P-04 | Armazenamento externo de backup | Cloudflare R2 (plano gratuito) | R$ 0 no nível gratuito | **Decisão do proprietário**: criar a conta |
| P-05 | Validação jurídica de LGPD | Escritório ou consultoria | A cotar | **Decisão do proprietário** |
| P-06 | Provedor de e-mail transacional (códigos, avisos de reprovação) | Conta do proprietário do projeto, não da associação, pois o projeto será usado por outras associações | A cotar | **Decisão do proprietário**: adiada. Sem ele, o envio de código e a reprovação por e-mail não funcionam |

Observação: o plano Hobby da Vercel é restrito a uso não comercial. O site do Golden Park (associação sem fins lucrativos) segue nesse plano; confirmar o enquadramento nos termos da Vercel. Antes de atender outras associações ou cobrar pelo sistema, a hospedagem precisa de nova decisão.

## 2. Itens técnicos a fazer antes da publicação

- [ ] Trocar as senhas de desenvolvimento dos papéis de banco por segredos gerenciados (`meunier_app`, `meunier_plataforma`).
- [ ] Definir a chave de cifra de backup (`MEUNIER_CHAVE_BACKUP`) somente no cofre de segredos da produção. Ela fica sob guarda do proprietário, fora do repositório.
- [ ] Definir `MEUNIER_ORG_ID`, `DATABASE_URL` e `NODE_ENV=production` no ambiente de produção.
- [ ] Executar `npm audit` e revisar as dependências de terceiros.
- [ ] Aplicar as migrações (`scripts/migrar.ts`) no banco de produção.
- [ ] Confirmar que o cookie de sessão é `secure` em produção (HTTPS obrigatório).
- [ ] Agendar o backup diário e o teste de restauração trimestral (ver `BACKUP_RECUPERACAO.md`).
- [ ] Configurar `RESEND_API_KEY`, `MEUNIER_EMAIL_REMETENTE`, `MEUNIER_EMAIL_ADMIN` e `MEUNIER_EMAIL_OBRAS` no cofre de segredos (depende de P-06). Definir também `MEUNIER_URL_PUBLICA` (endereço do site, sem barra no final) para o aviso trazer o link.
- [ ] Pendências de segurança do `SEGURANCA.md` marcadas "antes de produção".

## 3. Publicação das fotos da galeria

Após a produção estar no ar, um administrador envia e outro publica, em `/admin/conteudo/fotos`:

| Arquivo | Legenda |
|---------|---------|
| IMG_1263 | Ilha da Represa 3 |
| IMG_1262 | Golden Gourmet |
| IMG_1261 | Golden Restaurante |
| IMG_1259 | Quadras de tênis |
| IMG_1258 | Quadra de tênis |
| IMG_1260 | Quadra poliesportiva |
| IMG_1257 | Represa 2 |
| IMG_1256 | Portaria |

## 4. Próximo passo

Escolher as opções de P-01 a P-05 e autorizar expressamente cada contratação. Só depois disso a produção será criada.

## 5. Organização inicial (ambiente de testes)

Comando `npm run criar-organizacao`, com as variáveis `DATABASE_OWNER_URL`, `MEUNIER_ADMIN_EMAIL`, `MEUNIER_ADMIN_NOME` e `MEUNIER_ADMIN_SENHA` (mínimo 12 caracteres). Cria a organização `golden-park`, o administrador e a licença especial com os módulos da fase 2. Não contém dados de moradores. Ao final, imprime a linha `MEUNIER_ORG_ID=...` para o `.env.local`. Coberto por `tests/criar_organizacao.test.ts`.

## Pendências de segurança e acesso (diretoria)

- MFA desligado (`src/seguranca/politica.ts`, `MFA_ATIVO = false`) por decisão da administração para ganhar tempo. Especificação exige MFA para perfis privilegiados. Reavaliar antes de publicar contas da diretoria.
- Papel `diretoria` passou a ter `conteudo.ver` e `conteudo.publicar` (revisar e publicar conteúdo do site, sem editar). Vale só para organizações criadas depois; a organização Golden Park precisa ter o papel ajustado manualmente.
