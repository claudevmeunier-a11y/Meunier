import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { bancos, fecharBancos, novaOrganizacao, novoUsuario } from './apoio.js';
import { adicionarParticipante } from '../src/identidade/participacoes.js';
import { criarLicenca, definirModulo } from '../src/plataforma/servico.js';
import { comOrganizacao } from '../src/nucleo/db.js';
import { agendarFoodTruck } from '../src/servicos/food_truck.js';
import { salvarFicha } from '../src/servicos/food_truck_ficha.js';
import { aceitarConvocacao, cancelarVisita, horaLocal, type Aviso } from '../src/servicos/food_truck_automacao.js';
import { rotinaFoodTruck } from '../src/servicos/food_truck_rotina.js';

const app = bancos.app;
const as = (dia: number, h: number, min = 0) => new Date(Date.UTC(2031, 2, dia, h + 3, min));
const data = (dia: number) => `2031-03-${String(dia).padStart(2, '0')}`;

describe('rotina de prazos do Food Truck', () => {
  let org: Awaited<ReturnType<typeof novaOrganizacao>>;
  const sql = (q: string, args: unknown[]) => comOrganizacao(app, org.id, (c) => c.query(q, args));
  async function fornecedor(nome: string) {
    const u = await novoUsuario(nome);
    await adicionarParticipante(app, { organizacaoId: org.id, usuarioId: org.admin.id }, { email: u.email, papeis: ['food_truck'] });
    await salvarFicha(app, org.id, u.id, { nome: 'Truck', tipoComida: 'doce', descricao: 'Bolo', whatsapp: '19999990000', responsavelNome: 'Maria Silva', cpf: '52998224725', endereco: 'Rua das Flores, 10', placa: 'ABC1D23', tipoVeiculo: 'caminhao', marcaVeiculo: 'Ford', modeloVeiculo: 'Cargo 816', corVeiculo: 'Branco', aceiteRegulamento: true });
    await bancos.dono.query("UPDATE servicos.fichas_food_truck SET situacao_cadastro = 'aprovado' WHERE usuario_id = $1", [u.id]);
    return u;
  }
  const visita = async (u: string, d: string, evento: string | null = null) => (await sql(
    `INSERT INTO servicos.agendamentos_food_truck (organizacao_id, data, categoria, nome, agendado_por, evento_id) VALUES ($1,$2,'doce','Truck',$3,$4) RETURNING id`, [org.id, d, u, evento])).rows[0].id as string;
  const estado = async (id: string) => (await sql('SELECT estado FROM servicos.agendamentos_food_truck WHERE id = $1', [id])).rows[0].estado;
  const naFila = async (u: string, d: string, e = 'aguardando', prazo: Date | null = null) => (await sql(
    `INSERT INTO servicos.fila_espera_food_truck (organizacao_id, data, categoria, usuario_id, protocolo, estado, prazo_em) VALUES ($1,$2,'doce',$3,$4,$5,$6) RETURNING id`,
    [org.id, d, u, `T-${Math.random()}`, e, prazo])).rows[0].id as string;
  const estadoFila = async (id: string) => (await sql('SELECT estado FROM servicos.fila_espera_food_truck WHERE id = $1', [id])).rows[0].estado;

  beforeAll(async () => {
    org = await novaOrganizacao();
    await criarLicenca(bancos.plataforma, { organizacaoId: org.id, tipo: 'especial', modulos: ['portal_morador'], validaDe: '2020-01-01' });
    await definirModulo(bancos.plataforma, org.id, 'portal_morador', true);
  });
  afterAll(fecharBancos);

  it('às 16h registra a falta do dia, remove o evento e não pune visita anterior; repetir não duplica', async () => {
    const u = await fornecedor('rot1');
    const antiga = await visita(u.id, data(1));
    const doDia = await visita(u.id, data(2), 'evento-1');
    const removidos: string[] = [];
    const remover = async (id: string) => { removidos.push(id); };
    await rotinaFoodTruck(app, as(2, 16, 5), async () => {}, remover);
    await rotinaFoodTruck(app, as(2, 17, 5), async () => {}, remover);
    expect(await estado(doDia)).toBe('falta');
    expect(await estado(antiga)).toBe('agendada');
    expect(removidos).toEqual(['evento-1']);
    expect((await sql('SELECT bloqueios_aplicados FROM servicos.fichas_food_truck WHERE usuario_id = $1', [u.id])).rows[0].bloqueios_aplicados).toBe(1);
  });

  it('falha de e-mail ou de agenda não impede o registro da falta', async () => {
    const u = await fornecedor('rot2');
    const id = await visita(u.id, data(3), 'evento-2');
    const erro = async () => { throw new Error('fora do ar'); };
    const r = await rotinaFoodTruck(app, as(3, 16), erro, erro);
    expect(await estado(id)).toBe('falta');
    expect(r.falhasEmail).toBeGreaterThan(0);
    expect(r.falhasAgenda).toBe(1);
  });

  it('a fila pula o fornecedor bloqueado, e quem foi bloqueado depois de chamado não aceita', async () => {
    const [dono, bloqueado, livre] = [await fornecedor('rot3'), await fornecedor('rot4'), await fornecedor('rot5')];
    await sql('UPDATE servicos.fichas_food_truck SET bloqueado_ate = $2 WHERE usuario_id = $1', [bloqueado.id, data(20)]);
    const vDono = await visita(dono.id, data(5));
    const f1 = await naFila(bloqueado.id, data(5));
    const f2 = await naFila(livre.id, data(5));
    const envios: Aviso[] = [];
    // A fila só é chamada por cancelamento.
    await cancelarVisita(app, org.id, vDono, dono.id, as(5, 12), async (a) => { envios.push(a); });
    expect(await estadoFila(f1)).toBe('aguardando');
    expect(await estadoFila(f2)).toBe('convocada');
    expect(envios.some((e) => e.para === livre.email && e.assunto.includes('Vaga aberta'))).toBe(true);

    const f3 = await naFila(bloqueado.id, data(6), 'convocada', as(6, 13));
    await expect(aceitarConvocacao(app, org.id, f3, bloqueado.id, as(6, 12))).rejects.toThrow('bloqueado');

    // Vaga aceita pela fila nasce confirmada e não vira falta na rotina da hora limite.
    const ok = await aceitarConvocacao(app, org.id, f2, livre.id, as(5, 12, 20));
    await rotinaFoodTruck(app, as(5, 17), async () => {}, async () => {});
    expect(await estado(ok.agendamentoId)).toBe('confirmada');
  });

  it('visita marcada no próprio dia nasce confirmada; em data futura, não', async () => {
    const u = await fornecedor('rot6');
    const hoje = await agendarFoodTruck(app, org.id, { data: horaLocal(new Date()).data, categoria: 'doce', nome: 'Truck', agendadoPor: u.id });
    expect(await estado(hoje)).toBe('confirmada');
    const u2 = await fornecedor('rot7');
    expect(await estado(await agendarFoodTruck(app, org.id, { data: data(25), categoria: 'doce', nome: 'Truck', agendadoPor: u2.id }))).toBe('agendada');
  });

  it('agendamentos do Vercel são diários (limite do plano Hobby) e cobrem das 10h às 18h', () => {
    const { crons } = JSON.parse(readFileSync('vercel.json', 'utf8')) as { crons: { path: string; schedule: string }[] };
    for (const c of crons) expect(c.schedule).toMatch(/^\d+ \d+ \* \* \*$/);
    expect(crons.filter((c) => c.path === '/api/cron/food-truck').map((c) => Number(c.schedule.split(' ')[1]) - 3)).toEqual([10, 11, 12, 13, 14, 15, 16, 17, 18]);
  });
});
