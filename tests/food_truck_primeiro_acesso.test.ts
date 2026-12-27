import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bancos, curto, fecharBancos, novaOrganizacao, novoUsuario } from './apoio.js';
import { adicionarParticipante } from '../src/identidade/participacoes.js';
import { criarLicenca, definirModulo } from '../src/plataforma/servico.js';
import { ErroAutorizacao } from '../src/nucleo/erros.js';
import { comOrganizacao } from '../src/nucleo/db.js';
import { permissoesEfetivas } from '../src/autorizacao/permissoes.js';
import { fichaFornecedorAdmin } from '../src/servicos/food_truck_fornecedores.js';
import { salvarFicha } from '../src/servicos/food_truck_ficha.js';
import { entrar, validarSessao } from '../src/identidade/servico.js';
import { redefinirSenha } from '../src/identidade/redefinicao.js';
import { definirEmailFornecedor, gerarLinkPrimeiroAcesso, textoPrimeiroAcesso } from '../src/servicos/food_truck_primeiro_acesso.js';

const app = bancos.app;

describe('Food Truck: link de primeiro acesso enviado pela Administração', () => {
  let org: Awaited<ReturnType<typeof novaOrganizacao>>;
  let gestor: { organizacaoId: string; usuarioId: string };
  let ft: { id: string; email: string };
  const emailDe = async (id: string) => (await bancos.dono.query('SELECT email FROM identidade.usuarios WHERE id = $1', [id])).rows[0].email as string;

  beforeAll(async () => {
    org = await novaOrganizacao();
    await criarLicenca(bancos.plataforma, { organizacaoId: org.id, tipo: 'especial', modulos: ['portal_morador'], validaDe: '2020-01-01' });
    await definirModulo(bancos.plataforma, org.id, 'portal_morador', true);
    gestor = { organizacaoId: org.id, usuarioId: org.admin.id };
    ft = await novoUsuario('ft_acesso');
    await adicionarParticipante(app, gestor, { email: ft.email, papeis: ['food_truck'] });
    await salvarFicha(app, org.id, ft.id, {
      nome: 'Truck Sem Acesso', tipoComida: 'doce', descricao: 'Bolo', whatsapp: '19999990000', responsavelNome: 'Ana Souza',
      cpf: '52998224725', endereco: 'Rua A, 1', placa: 'ABC1D23', tipoVeiculo: 'van', marcaVeiculo: 'Fiat',
      modeloVeiculo: 'Ducato', corVeiculo: 'Branca', aceiteRegulamento: true,
    });
    // Estado real das fichas vindas do grupo de WhatsApp: conta criada, sem e-mail verdadeiro.
    await bancos.dono.query("UPDATE identidade.usuarios SET email = 'pendente.' || id || '@invalido.local' WHERE id = $1", [ft.id]);
  });
  afterAll(fecharBancos);

  it('recusa enviar o link enquanto o e-mail for provisório', async () => {
    await expect(gerarLinkPrimeiroAcesso(app, gestor, ft.id)).rejects.toThrow('sem e-mail');
  });

  it('registra o e-mail informado pelo fornecedor', async () => {
    const novo = `truck-${curto()}@fornecedor.teste`;
    await definirEmailFornecedor(app, gestor, ft.id, novo);
    expect(await emailDe(ft.id)).toBe(novo);
    const evento = (await bancos.dono.query(
      "SELECT dados FROM auditoria.eventos WHERE organizacao_id = $1 AND acao = 'food_truck.email_acesso_definido' AND alvo_id = $2",
      [org.id, ft.id])).rows[0];
    expect(evento.dados.provisorioAntes).toBe(true);
  });

  it('recusa e-mail inválido e e-mail já usado por outra conta', async () => {
    await expect(definirEmailFornecedor(app, gestor, ft.id, 'sem-arroba')).rejects.toThrow('e-mail válido');
    const outro = await novoUsuario('ft_outro_email');
    await expect(definirEmailFornecedor(app, gestor, ft.id, outro.email)).rejects.toThrow('já é usado');
  });

  it('gera link de 72 horas que cria a senha uma única vez', async () => {
    const r = await gerarLinkPrimeiroAcesso(app, gestor, ft.id);
    expect(r.nome).toBe('Truck Sem Acesso');
    // Nenhuma senha no texto do e-mail: só o link.
    const texto = textoPrimeiroAcesso(r.nome, `https://site.invalid/entrar/redefinir?token=${r.token}`);
    expect(texto).toContain('/entrar/redefinir?token=');
    expect(texto).not.toMatch(/senha (provisória|temporária):/i);

    const validade = (await bancos.dono.query(
      "SELECT round(extract(epoch from (expira_em - now())) / 3600) AS horas FROM identidade.redefinicoes_senha WHERE usuario_id = $1 ORDER BY criado_em DESC LIMIT 1",
      [ft.id])).rows[0].horas;
    expect(Number(validade)).toBe(72);

    // O fornecedor cria a senha e entra; o link não serve de novo.
    await redefinirSenha(app, r.token, 'senha123nova');
    expect(await entrar(app, { email: r.email, senha: 'senha123nova' })).toBeTruthy();
    await expect(redefinirSenha(app, r.token, 'outrasenha99')).rejects.toThrow();
  });

  it('registra o envio na auditoria', async () => {
    const n = (await bancos.dono.query(
      "SELECT count(*)::int AS n FROM auditoria.eventos WHERE organizacao_id = $1 AND acao = 'food_truck.primeiro_acesso_enviado' AND alvo_id = $2",
      [org.id, ft.id])).rows[0].n;
    expect(n).toBeGreaterThan(0);
  });

  it('permite ao Administrativo comum corrigir o e-mail na ficha sem conceder gestão geral de usuários', async () => {
    const op = await novoUsuario('operador_ft');
    await adicionarParticipante(app, gestor, { email: op.email, papeis: ['administrador'] });
    const ctx = { organizacaoId: org.id, usuarioId: op.id };
    const perms = await comOrganizacao(app, org.id, (c) => permissoesEfetivas(c, ctx));
    expect(perms.has('food_truck.gerenciar')).toBe(true);
    expect(perms.has('usuarios.gerenciar')).toBe(false);
    const antigo = await emailDe(ft.id);
    const login = await entrar(app, { email: antigo, senha: 'senha123nova' });
    expect(login.status).toBe('ok');
    if (login.status !== 'ok') throw new Error('login sintético não concluído');
    const linkAntigo = await gerarLinkPrimeiroAcesso(app, ctx, ft.id);
    const antes = await fichaFornecedorAdmin(app, ctx, ft.id, '2026-12-27');
    const novo = `atualizado-${curto()}@fornecedor.teste`;
    await definirEmailFornecedor(app, ctx, ft.id, novo.toUpperCase());
    expect(await emailDe(ft.id)).toBe(novo);
    expect(await validarSessao(app, login.token)).toBeNull();
    await expect(redefinirSenha(app, linkAntigo.token, 'nao-deve-valer123')).rejects.toThrow();
    await expect(entrar(app, { email: antigo, senha: 'senha123nova' })).rejects.toThrow();
    expect((await entrar(app, { email: novo, senha: 'senha123nova' })).status).toBe('ok');
    const depois = await fichaFornecedorAdmin(app, ctx, ft.id, '2026-12-27');
    expect(depois).toEqual({ ...antes, email: novo });
    expect((await bancos.dono.query(`SELECT 1 FROM auditoria.eventos WHERE organizacao_id = $1 AND usuario_id = $2 AND alvo_id = $3 AND acao = 'food_truck.email_acesso_definido'`, [org.id, op.id, ft.id])).rowCount).toBe(1);
    // Nome e outros papéis não são editáveis esta via; nem uma conta sem ficha.
    await expect(definirEmailFornecedor(app, ctx, op.id, `nao-${curto()}@fornecedor.teste`)).rejects.toThrow('Fornecedor não encontrado');
    const outra = await novaOrganizacao();
    await criarLicenca(bancos.plataforma, { organizacaoId: outra.id, tipo: 'especial', modulos: ['portal_morador'], validaDe: '2020-01-01' });
    await definirModulo(bancos.plataforma, outra.id, 'portal_morador', true);
    await expect(definirEmailFornecedor(app, { organizacaoId: outra.id, usuarioId: outra.admin.id }, ft.id, `outra-${curto()}@fornecedor.teste`)).rejects.toThrow('Fornecedor não encontrado');
    expect(await emailDe(ft.id)).toBe(novo);
  });

  it('impede o Administrativo de alterar a credencial de uma conta que também possui papel interno', async () => {
    const op = await novoUsuario('operador_ficha');
    await adicionarParticipante(app, gestor, { email: op.email, papeis: ['administrador'] });
    const alvo = await novoUsuario('compartilhado_ft');
    await adicionarParticipante(app, gestor, { email: alvo.email, papeis: ['food_truck', 'gestor_sistema'] });
    await comOrganizacao(app, org.id, (c) => c.query(`INSERT INTO servicos.fichas_food_truck (organizacao_id, usuario_id, nome, tipo_comida, descricao, whatsapp)
      VALUES ($1, $2, 'Fornecedor sintético', 'doce', 'Teste', '11999990000')`, [org.id, alvo.id]));
    await expect(definirEmailFornecedor(app, { organizacaoId: org.id, usuarioId: op.id }, alvo.id, `protegido-${curto()}@fornecedor.teste`)).rejects.toBeInstanceOf(ErroAutorizacao);
    expect(await emailDe(alvo.id)).toBe(alvo.email);
  });

  it('exige food_truck.gerenciar no servidor', async () => {
    const morador = await novoUsuario('morador_acesso');
    await adicionarParticipante(app, gestor, { email: morador.email, papeis: ['morador'] });
    const ctxMorador = { organizacaoId: org.id, usuarioId: morador.id };
    await expect(gerarLinkPrimeiroAcesso(app, ctxMorador, ft.id)).rejects.toThrow(ErroAutorizacao);
    await expect(definirEmailFornecedor(app, ctxMorador, ft.id, 'x@y.invalid')).rejects.toThrow(ErroAutorizacao);
  });
});
