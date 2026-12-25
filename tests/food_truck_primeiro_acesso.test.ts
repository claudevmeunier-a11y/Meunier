import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bancos, curto, fecharBancos, novaOrganizacao, novoUsuario } from './apoio.js';
import { adicionarParticipante } from '../src/identidade/participacoes.js';
import { criarLicenca, definirModulo } from '../src/plataforma/servico.js';
import { ErroAutorizacao } from '../src/nucleo/erros.js';
import { salvarFicha } from '../src/servicos/food_truck_ficha.js';
import { entrar } from '../src/identidade/servico.js';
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

  it('exige food_truck.gerenciar no servidor', async () => {
    const morador = await novoUsuario('morador_acesso');
    await adicionarParticipante(app, gestor, { email: morador.email, papeis: ['morador'] });
    const ctxMorador = { organizacaoId: org.id, usuarioId: morador.id };
    await expect(gerarLinkPrimeiroAcesso(app, ctxMorador, ft.id)).rejects.toThrow(ErroAutorizacao);
    await expect(definirEmailFornecedor(app, ctxMorador, ft.id, 'x@y.invalid')).rejects.toThrow(ErroAutorizacao);
  });
});
