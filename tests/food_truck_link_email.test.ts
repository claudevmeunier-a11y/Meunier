import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bancos, fecharBancos, novaOrganizacao, novoUsuario } from './apoio.js';
import { comOrganizacao } from '../src/nucleo/db.js';
import { adicionarParticipante } from '../src/identidade/participacoes.js';
import { salvarFicha } from '../src/servicos/food_truck_ficha.js';
import { executarAcaoDoLink, gerarTokenAcao, lerTokenAcao, lerTokenFoto, limiteDaVisita, linksDaVisita } from '../src/servicos/food_truck_link_email.js';
import { avisoLembrete } from '../src/servicos/food_truck_automacao.js';
import { comVisual } from '../src/servicos/email_visual.js';
import { PARAMETROS_PADRAO } from '../src/servicos/food_truck_parametros.js';

const app = bancos.app;
const DIA = '2031-05-10';
const as = (h: number, min = 0) => new Date(`${DIA}T${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}:00-03:00`);

describe('confirmar e cancelar pelo e-mail', () => {
  let org: Awaited<ReturnType<typeof novaOrganizacao>>;
  let truck: { id: string };
  const visita = async (estado = 'agendada') => (await comOrganizacao(app, org.id, (c) => c.query(
    `INSERT INTO servicos.agendamentos_food_truck (organizacao_id, data, categoria, nome, agendado_por, estado) VALUES ($1,$2,'doce','Truck',$3,$4) RETURNING id`,
    [org.id, DIA, truck.id, estado]))).rows[0].id as string;
  const estado = async (id: string) => (await bancos.dono.query('SELECT estado FROM servicos.agendamentos_food_truck WHERE id = $1', [id])).rows[0].estado;

  beforeAll(async () => {
    org = await novaOrganizacao();
    truck = await novoUsuario('link-email');
    await adicionarParticipante(app, { organizacaoId: org.id, usuarioId: org.admin.id }, { email: (truck as { email: string } & typeof truck).email, papeis: ['food_truck'] });
    await salvarFicha(app, org.id, truck.id, { nome: 'Truck Link', tipoComida: 'doce', descricao: 'Bolo', whatsapp: '19999990000', responsavelNome: 'Maria Silva', cpf: '52998224725', endereco: 'Rua das Flores, 10', placa: 'ABC1D23', tipoVeiculo: 'van', marcaVeiculo: 'Fiat', modeloVeiculo: 'Ducato', corVeiculo: 'Branco', aceiteRegulamento: true });
  });
  afterAll(fecharBancos);

  it('token assinado: vale só para a visita e ação, recusa adulteração e expira na hora limite', () => {
    const ag = '11111111-1111-4111-8111-111111111111';
    const tk = gerarTokenAcao({ organizacaoId: org.id, agendamentoId: ag, acao: 'confirmar', expiraEm: limiteDaVisita(DIA, 16) });
    expect(lerTokenAcao(tk, as(10))).toEqual({ organizacaoId: org.id, agendamentoId: ag, acao: 'confirmar' });
    expect(lerTokenAcao(tk, as(16, 1))).toBeNull();
    const [corpo, ass] = tk.split('.');
    const outro = Buffer.from(Buffer.from(corpo!, 'base64url').toString().replace('confirmar', 'cancelar')).toString('base64url');
    expect(lerTokenAcao(`${outro}.${ass}`, as(10))).toBeNull();
    expect(lerTokenAcao('lixo', as(10))).toBeNull();
  });

  it('confirma pelo botão da página e não repete; cancela dentro do prazo', async () => {
    const v1 = await visita();
    const links = linksDaVisita(org.id, v1, DIA, 16);
    const tkC = links.confirmar.split('/').pop()!;
    const envio = async () => {};
    expect((await executarAcaoDoLink(app, tkC, envio, as(10))).acao).toBe('confirmar');
    expect(await estado(v1)).toBe('confirmada');
    await executarAcaoDoLink(app, tkC, envio, as(10, 5)); // repetir não dá erro
    const v2 = await visita();
    const tkX = linksDaVisita(org.id, v2, DIA, 16).cancelar.split('/').pop()!;
    await executarAcaoDoLink(app, tkX, envio, as(11));
    expect(await estado(v2)).toBe('cancelada');
    const v3 = await visita();
    await expect(executarAcaoDoLink(app, linksDaVisita(org.id, v3, DIA, 16).confirmar.split('/').pop()!, envio, as(16, 30))).rejects.toThrow('não vale mais');
    const aud = await bancos.dono.query("SELECT count(*)::int AS n FROM auditoria.eventos WHERE organizacao_id = $1 AND acao LIKE 'food_truck.visita_%_por_email'", [org.id]);
    expect(aud.rows[0].n).toBe(2);
  });

  it('token de foto só serve para a foto e não para ações', () => {
    const l = linksDaVisita(org.id, '22222222-2222-4222-8222-222222222222', DIA, 16);
    const tkFoto = l.foto.split('/').pop()!;
    expect(lerTokenFoto(tkFoto, as(10))).not.toBeNull();
    expect(lerTokenAcao(tkFoto, as(10))).toBeNull();
    expect(lerTokenFoto(l.confirmar.split('/').pop()!, as(10))).toBeNull();
  });

  it('o lembrete leva os dois botões no texto e na versão visual', () => {
    const acoes = { confirmar: 'https://x.test/visita-food-truck/a.b', cancelar: 'https://x.test/visita-food-truck/c.d' };
    const a = comVisual(avisoLembrete('a@b.test', 'Truck', '18h às 22h', PARAMETROS_PADRAO, acoes));
    expect(a.texto).toContain('Confirmar presença: https://x.test/visita-food-truck/a.b');
    expect(a.html).toContain('Confirmar presença');
    expect(a.html).toContain('Cancelar visita');
    expect(a.html).toContain('href="https://x.test/visita-food-truck/c.d"');
    expect(a.html).toContain('até as 16h de hoje');
    expect(a.html).toContain('1ª falta: bloqueio de 1 mês.');
    expect(a.html).toContain('Abrir o Portal do Food Truck');
    expect(a.html).not.toContain('Mensagem de teste');
    expect(a.html).not.toContain('<script');
    expect('acoes' in a).toBe(false);
    expect('lembrete' in a).toBe(false);
  });
});
