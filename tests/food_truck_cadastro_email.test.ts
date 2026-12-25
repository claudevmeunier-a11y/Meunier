import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bancos, curto, fecharBancos, novaOrganizacao, novoUsuario } from './apoio.js';
import { adicionarParticipante } from '../src/identidade/participacoes.js';
import { entrar } from '../src/identidade/servico.js';
import { redefinirSenha } from '../src/identidade/redefinicao.js';
import { motivoParaIgnorar, processarPedidoCadastroEmail, type MensagemRecebida } from '../src/servicos/food_truck_cadastro_email.js';
import { mensagemDoProvedor } from '../src/servicos/food_truck_cadastro_email_entrada.js';

const app = bancos.app;
const OPCOES = { urlPublica: 'https://site.teste.invalid', dominioProprio: 'associacao.invalid' };

describe('Food Truck: pedido de cadastro por e-mail', () => {
  let org: Awaited<ReturnType<typeof novaOrganizacao>>;
  const respostas: { para: string; assunto: string; texto: string }[] = [];
  const avisos: { assunto: string; texto: string }[] = [];
  const envio = {
    responder: async (p: { para: string; assunto: string; texto: string }) => { respostas.push(p); },
    avisarAdministracao: async (p: { assunto: string; texto: string }) => { avisos.push(p); },
  };
  const msg = (de: string, extra: Partial<MensagemRecebida> = {}): MensagemRecebida => ({ mensagemId: `<${curto()}@mail.invalid>`, de, nome: 'Truck Sintético', ...extra });

  beforeAll(async () => { org = await novaOrganizacao(); });
  afterAll(fecharBancos);

  it('cria a conta pendente, com papel food_truck, e responde com link de primeiro acesso (sem senha)', async () => {
    const email = `truck-${curto()}@fornecedor.invalid`;
    const r = await processarPedidoCadastroEmail(app, org.id, msg(`Truck Sintético <${email}>`), envio, OPCOES);
    expect(r.resultado).toBe('conta_criada');
    const resposta = respostas.at(-1)!;
    expect(resposta.para).toBe(email);
    expect(resposta.texto).toContain('/entrar/redefinir?token=');
    expect(resposta.texto).not.toMatch(/senha (provisória|temporária):/i);
    expect(avisos.at(-1)!.texto).not.toContain(email);

    const papeis = (await bancos.dono.query(
      `SELECT pa.codigo FROM identidade.participacoes p JOIN identidade.participacao_papeis pp ON pp.participacao_id = p.id
         JOIN identidade.papeis pa ON pa.id = pp.papel_id JOIN identidade.usuarios u ON u.id = p.usuario_id
        WHERE p.organizacao_id = $1 AND u.email = $2`, [org.id, email])).rows.map((x) => x.codigo);
    expect(papeis).toEqual(['food_truck']);
    // Sem ficha: o cadastro só segue para aprovação depois que o fornecedor preencher.
    const fichas = (await bancos.dono.query('SELECT count(*)::int AS n FROM servicos.fichas_food_truck WHERE organizacao_id = $1', [org.id])).rows[0].n;
    expect(fichas).toBe(0);

    // O link cria a senha uma única vez.
    const token = resposta.texto.match(/token=([^\s]+)/)![1];
    await redefinirSenha(app, token, 'senha-nova-sintetica-456');
    await expect(redefinirSenha(app, token, 'outra-senha-sintetica-789')).rejects.toThrow();
    const sessao = await entrar(app, { email, senha: 'senha-nova-sintetica-456', ip: '127.0.0.1' } );
    expect(sessao).toBeTruthy();
  });

  it('a mesma mensagem processada duas vezes não duplica nada', async () => {
    const m = msg(`dup-${curto()}@fornecedor.invalid`);
    expect((await processarPedidoCadastroEmail(app, org.id, m, envio, OPCOES)).resultado).toBe('conta_criada');
    const antes = respostas.length;
    expect((await processarPedidoCadastroEmail(app, org.id, m, envio, OPCOES)).resultado).toBe('duplicado');
    expect(respostas.length).toBe(antes);
  });

  it('limita a um pedido por remetente em 24 h', async () => {
    const email = `rep-${curto()}@fornecedor.invalid`;
    await processarPedidoCadastroEmail(app, org.id, msg(email), envio, OPCOES);
    const antes = respostas.length;
    expect((await processarPedidoCadastroEmail(app, org.id, msg(email), envio, OPCOES)).resultado).toBe('limite');
    expect(respostas.length).toBe(antes);
  });

  it('e-mail que já tem acesso recebe só a orientação de "Esqueci minha senha"', async () => {
    const u = await novoUsuario('morador-ft-email');
    await adicionarParticipante(app, { organizacaoId: org.id, usuarioId: org.admin.id }, { email: u.email, papeis: ['morador'] });
    const r = await processarPedidoCadastroEmail(app, org.id, msg(u.email), envio, OPCOES);
    expect(r.resultado).toBe('ja_cadastrado');
    expect(respostas.at(-1)!.texto).toContain('Esqueci minha senha');
    expect(respostas.at(-1)!.texto).not.toContain('token=');
  });

  it('ignora respostas automáticas, listas, o próprio domínio e remetentes não autenticados', async () => {
    const antes = respostas.length;
    const casos: MensagemRecebida[] = [
      msg(`a-${curto()}@fornecedor.invalid`, { cabecalhos: { 'auto-submitted': 'auto-replied' } }),
      msg(`b-${curto()}@fornecedor.invalid`, { cabecalhos: { precedence: 'bulk' } }),
      msg(`c-${curto()}@fornecedor.invalid`, { cabecalhos: { 'list-id': '<lista.invalid>' } }),
      msg('mailer-daemon@fornecedor.invalid'),
      msg('adm@associacao.invalid'),
      msg(`d-${curto()}@fornecedor.invalid`, { autenticacao: { dmarc: 'fail' } }),
      msg('isto nao e email'),
    ];
    for (const m of casos) expect((await processarPedidoCadastroEmail(app, org.id, m, envio, OPCOES)).resultado).toBe('ignorado');
    expect(respostas.length).toBe(antes);
    expect(motivoParaIgnorar(msg('x@f.invalid', { autenticacao: { spf: 'pass', dkim: 'fail' } }), 'x@f.invalid', 'associacao.invalid')).toBeNull();
  });

  it('respeita o teto diário de contas novas da organização e avisa quem esbarra nele', async () => {
    const outra = await novaOrganizacao();
    expect((await processarPedidoCadastroEmail(app, outra.id, msg(`t1-${curto()}@f.invalid`), envio, { ...OPCOES, limiteDiario: 1 })).resultado).toBe('conta_criada');
    const barrado = `t2-${curto()}@f.invalid`;
    expect((await processarPedidoCadastroEmail(app, outra.id, msg(barrado), envio, { ...OPCOES, limiteDiario: 1 })).resultado).toBe('limite');
    // Quem esbarra no teto recebe retorno, para não ficar no escuro nem reenviar.
    expect(respostas.at(-1)).toMatchObject({ para: barrado });
    expect(respostas.at(-1)!.texto).toContain('Recebemos seu pedido');
    expect(avisos.at(-1)!.assunto).toContain('teto diário');
  });

  it('atende quem já tem cadastro mesmo depois do teto diário, porque ele não cria conta', async () => {
    const outra = await novaOrganizacao();
    const email = `ja-${curto()}@f.invalid`;
    expect((await processarPedidoCadastroEmail(app, outra.id, msg(email), envio, { ...OPCOES, limiteDiario: 1 })).resultado).toBe('conta_criada');
    // Teto já atingido: o mesmo endereço volta a escrever no dia seguinte.
    await bancos.dono.query(
      "UPDATE servicos.pedidos_cadastro_food_truck_email SET recebido_em = now() - interval '25 hours' WHERE organizacao_id = $1 AND remetente_email = $2",
      [outra.id, email]);
    await processarPedidoCadastroEmail(app, outra.id, msg(`enche-${curto()}@f.invalid`), envio, { ...OPCOES, limiteDiario: 1 });
    const r = await processarPedidoCadastroEmail(app, outra.id, msg(email), envio, { ...OPCOES, limiteDiario: 1 });
    expect(r.resultado).toBe('ja_cadastrado');
    expect(respostas.at(-1)!.texto).toContain('Esqueci minha senha');
  });

  it('lê o corpo do webhook do provedor', () => {
    const m = mensagemDoProvedor({ messageId: 123, fromAddress: 'a@f.invalid', sender: 'Truck', toAddress: 'FoodTruck@associacao.invalid, outro@x.invalid', headers: { 'Auto-Submitted': 'no' } });
    expect(m).toMatchObject({ mensagemId: '123', de: 'a@f.invalid', nome: 'Truck', para: ['foodtruck@associacao.invalid', 'outro@x.invalid'], cabecalhos: { 'auto-submitted': 'no' } });
    expect(mensagemDoProvedor({ subject: 'sem remetente' })).toBeNull();
  });
});
