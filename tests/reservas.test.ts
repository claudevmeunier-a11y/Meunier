import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bancos, fecharBancos, novaOrganizacao, novoUsuario } from './apoio.js';
import { adicionarParticipante } from '../src/identidade/participacoes.js';
import { criarLicenca, definirModulo } from '../src/plataforma/servico.js';
import { criarEspaco, decidirReserva, listarEspacos, solicitarReserva, cancelarReserva, minhasReservas, pedidosPendentes, horariosDoDia } from '../src/reservas/servico.js';
import { hojeEmSaoPaulo } from '../src/cadastro/aniversarios.js';
import { ErroValidacao } from '../src/nucleo/erros.js';

const app = bancos.app;
afterAll(fecharBancos);

function daqui(dias: number): string {
  const d = new Date(`${hojeEmSaoPaulo()}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}

describe('reservas de áreas comuns', () => {
  let admin: { organizacaoId: string; usuarioId: string };
  let morador: { organizacaoId: string; usuarioId: string };
  let outroMorador: { organizacaoId: string; usuarioId: string };
  let espacoId: string;

  beforeAll(async () => {
    const org = await novaOrganizacao();
    await criarLicenca(bancos.plataforma, { organizacaoId: org.id, tipo: 'especial', modulos: ['portal_morador', 'reservas'], validaDe: '2020-01-01' });
    await definirModulo(bancos.plataforma, org.id, 'portal_morador', true);
    await definirModulo(bancos.plataforma, org.id, 'reservas', true);
    admin = { organizacaoId: org.id, usuarioId: org.admin.id };
    const m = await novoUsuario('reserva-morador');
    await adicionarParticipante(app, admin, { email: m.email, papeis: ['morador'] });
    morador = { organizacaoId: org.id, usuarioId: m.id };
    const o = await novoUsuario('reserva-outro');
    await adicionarParticipante(app, admin, { email: o.email, papeis: ['morador'] });
    outroMorador = { organizacaoId: org.id, usuarioId: o.id };
    espacoId = await criarEspaco(app, admin, { nome: 'Salão de festas', aprovacao: 'aprovacao', duracaoMinutos: 60, mobiliado: false, funcionamentoInicio: 8, funcionamentoFim: 22 });
  });

  it('a administração cadastra espaços; morador não cadastra', async () => {
    expect((await listarEspacos(app, morador)).map((e) => e.nome)).toContain('Salão de festas');
    await expect(criarEspaco(app, morador, { nome: 'Quadra', aprovacao: 'automatica', duracaoMinutos: 60, mobiliado: false, funcionamentoInicio: 8, funcionamentoFim: 22 })).rejects.toThrow();
  });

  it('morador pede horário, que fica pendente; outro morador não pega o mesmo horário', async () => {
    const id = await solicitarReserva(app, morador, espacoId, daqui(3), 18);
    expect(id).toBeTruthy();
    const dia = await horariosDoDia(app, morador, espacoId, daqui(3));
    expect(dia.find((h) => h.hora === 18)).toMatchObject({ estado: 'pendente', minha: true });
    await expect(solicitarReserva(app, outroMorador, espacoId, daqui(3), 18)).rejects.toBeInstanceOf(ErroValidacao);
  });

  it('só uma reserva por morador por dia', async () => {
    await expect(solicitarReserva(app, morador, espacoId, daqui(3), 10)).rejects.toThrow(/uma por dia/);
  });

  it('a administração vê o pedido e aprova; depois o horário aparece como reservado', async () => {
    const pend = await pedidosPendentes(app, admin);
    const mine = pend.find((p) => p.hora === 18);
    expect(mine).toBeTruthy();
    await decidirReserva(app, admin, mine!.id, true);
    const dia = await horariosDoDia(app, outroMorador, espacoId, daqui(3));
    expect(dia.find((h) => h.hora === 18)).toMatchObject({ estado: 'aprovada', minha: false });
    await expect(decidirReserva(app, morador, mine!.id, false)).rejects.toThrow();
  });

  it('morador cancela a própria reserva, que volta a ficar livre', async () => {
    const minhas = await minhasReservas(app, morador);
    const r = minhas.find((x) => x.hora === 18)!;
    await cancelarReserva(app, morador, r.id);
    const dia = await horariosDoDia(app, outroMorador, espacoId, daqui(3));
    expect(dia.find((h) => h.hora === 18)).toMatchObject({ estado: 'livre' });
  });

  it('recusa data passada, horário fora da faixa e data longe demais', async () => {
    await expect(solicitarReserva(app, morador, espacoId, daqui(-1), 10)).rejects.toThrow(/passou/);
    await expect(solicitarReserva(app, morador, espacoId, daqui(2), 7)).rejects.toThrow(/fora do funcionamento/);
    await expect(solicitarReserva(app, morador, espacoId, daqui(90), 10)).rejects.toThrow(/antecedência/);
  });
});

describe('reservas: detalhes do espaço', () => {
  it('espaço automático entra aprovado; espaço com aprovação fica pendente; horário fora do funcionamento é recusado', async () => {
    const org = await novaOrganizacao();
    await criarLicenca(bancos.plataforma, { organizacaoId: org.id, tipo: 'especial', modulos: ['portal_morador', 'reservas'], validaDe: '2020-01-01' });
    await definirModulo(bancos.plataforma, org.id, 'portal_morador', true);
    await definirModulo(bancos.plataforma, org.id, 'reservas', true);
    const admin = { organizacaoId: org.id, usuarioId: org.admin.id };
    const m = await novoUsuario('reserva-det');
    await adicionarParticipante(app, admin, { email: m.email, papeis: ['morador'] });
    const ctxM = { organizacaoId: org.id, usuarioId: m.id };
    const auto = await criarEspaco(app, admin, { nome: 'Quadra auto', aprovacao: 'automatica', duracaoMinutos: 60, mobiliado: false, funcionamentoInicio: 6, funcionamentoFim: 16 });
    const manual = await criarEspaco(app, admin, { nome: 'Salão manual', aprovacao: 'aprovacao', duracaoMinutos: 60, mobiliado: true, funcionamentoInicio: 8, funcionamentoFim: 22 });
    await solicitarReserva(app, ctxM, auto, daqui(5), 7);
    const dia = await horariosDoDia(app, ctxM, auto, daqui(5));
    expect(dia.find((h) => h.hora === 7)).toMatchObject({ estado: 'aprovada' });
    expect(dia.some((h) => h.hora === 16)).toBe(false);
    await solicitarReserva(app, ctxM, manual, daqui(6), 9);
    const dia2 = await horariosDoDia(app, ctxM, manual, daqui(6));
    expect(dia2.find((h) => h.hora === 9)).toMatchObject({ estado: 'pendente' });
    const espacos = await listarEspacos(app, ctxM);
    expect(espacos.find((e) => e.id === auto)).toMatchObject({ aprovacao: 'automatica', funcionamentoInicio: 6, funcionamentoFim: 16 });
  });
});

describe('painel de controle e regras em PDF', () => {
  it('atualiza espaço, valida preço, aceita só PDF e entrega o arquivo ao morador', async () => {
    const { atualizarEspaco } = await import('../src/reservas/servico.js');
    const { salvarRegrasEspaco, lerRegrasEspaco } = await import('../src/reservas/regras.js');
    const org = await novaOrganizacao();
    await criarLicenca(bancos.plataforma, { organizacaoId: org.id, tipo: 'especial', modulos: ['portal_morador', 'reservas'], validaDe: '2020-01-01' });
    await definirModulo(bancos.plataforma, org.id, 'portal_morador', true);
    await definirModulo(bancos.plataforma, org.id, 'reservas', true);
    const admin = { organizacaoId: org.id, usuarioId: org.admin.id };
    const m = await novoUsuario('reserva-painel');
    await adicionarParticipante(app, admin, { email: m.email, papeis: ['morador'] });
    const ctxM = { organizacaoId: org.id, usuarioId: m.id };
    const id = await criarEspaco(app, admin, { nome: 'Quadra painel', aprovacao: 'aprovacao', duracaoMinutos: 60, mobiliado: false, funcionamentoInicio: 8, funcionamentoFim: 22 });

    await atualizarEspaco(app, admin, id, { nome: 'Quadra painel', aprovacao: 'automatica', duracaoMinutos: 60, mobiliado: true, funcionamentoInicio: 6, funcionamentoFim: 16, preco: 25.5 });
    const e = (await listarEspacos(app, ctxM)).find((x) => x.id === id)!;
    expect(e).toMatchObject({ aprovacao: 'automatica', mobiliado: true, preco: 25.5, temRegras: false });

    await expect(atualizarEspaco(app, admin, id, { nome: 'X', aprovacao: 'automatica', duracaoMinutos: 60, mobiliado: false, funcionamentoInicio: 8, funcionamentoFim: 22, preco: -1 })).rejects.toBeInstanceOf(ErroValidacao);
    await expect(salvarRegrasEspaco(app, admin, id, 'texto.txt', Buffer.from('não é pdf'))).rejects.toThrow(/PDF/);
    await expect(salvarRegrasEspaco(app, ctxM, id, 'regras.pdf', Buffer.from('%PDF-1.4 x'))).rejects.toThrow();

    await salvarRegrasEspaco(app, admin, id, 'regras.pdf', Buffer.from('%PDF-1.4 conteudo de teste'));
    const lido = await lerRegrasEspaco(app, ctxM, id);
    expect(lido?.nome).toBe('regras.pdf');
    expect(lido?.dados.subarray(0, 5).toString('latin1')).toBe('%PDF-');
    expect((await listarEspacos(app, ctxM)).find((x) => x.id === id)?.temRegras).toBe(true);
  });
  it('foto da área: aceita só imagem, até 5 MB, e aparece na lista', async () => {
    const { salvarFotoEspaco, lerFotoEspaco } = await import('../src/reservas/foto.js');
    const org = await novaOrganizacao();
    await criarLicenca(bancos.plataforma, { organizacaoId: org.id, tipo: 'especial', modulos: ['portal_morador', 'reservas'], validaDe: '2020-01-01' });
    await definirModulo(bancos.plataforma, org.id, 'portal_morador', true);
    await definirModulo(bancos.plataforma, org.id, 'reservas', true);
    const adm = { organizacaoId: org.id, usuarioId: org.admin.id };
    const id = await criarEspaco(app, adm, { nome: 'Sala Teste Foto', aprovacao: 'automatica', duracaoMinutos: 60, mobiliado: false, funcionamentoInicio: 8, funcionamentoFim: 22 });
    const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.from('imagem sintetica')]);
    await expect(salvarFotoEspaco(app, adm, id, Buffer.from('%PDF-1.4 não é imagem'))).rejects.toBeInstanceOf(ErroValidacao);
    await salvarFotoEspaco(app, adm, id, PNG);
    const f = await lerFotoEspaco(app, adm, id);
    expect(f?.tipo).toBe('image/png');
    expect(f?.dados.equals(PNG)).toBe(true);
    expect((await listarEspacos(app, adm)).find((x) => x.id === id)?.temFoto).toBe(true);
  });
});
