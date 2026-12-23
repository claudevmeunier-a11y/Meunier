import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bancos, fecharBancos, novaOrganizacao, novoUsuario } from './apoio.js';
import { comOrganizacao } from '../src/nucleo/db.js';
import { adicionarParticipante } from '../src/identidade/participacoes.js';
import { criarLicenca, definirModulo } from '../src/plataforma/servico.js';
import { ErroAutorizacao, ErroValidacao } from '../src/nucleo/erros.js';
import { processarPrazos } from '../src/servicos/food_truck_automacao.js';
import { definirConfirmacaoEmailVagaFixa, criarVagaFixa, encerrarVagaFixa, gerarVisitasFixas, listarVagasFixas, validarVagaFixa } from '../src/servicos/food_truck_vagas_fixas.js';

const app = bancos.app;

describe('vagas fixas semanais do Food Truck', () => {
  let org: Awaited<ReturnType<typeof novaOrganizacao>>;
  let admin: { organizacaoId: string; usuarioId: string };
  let morador: { organizacaoId: string; usuarioId: string };

  async function ficha(nome: string) {
    const u = await novoUsuario('ft-fixa');
    await comOrganizacao(app, org.id, (c) => c.query(
      `INSERT INTO servicos.fichas_food_truck (organizacao_id, usuario_id, nome, tipo_comida, descricao, whatsapp, responsavel_nome)
       VALUES ($1, $2, $3, 'salgado', 'Descrição sintética', '11999990000', 'Responsável sintético')`,
      [org.id, u.id, nome],
    ));
    return u;
  }

  const visitas = (u: { id: string }) => comOrganizacao(app, org.id, async (c) => (await c.query(
    `SELECT to_char(data, 'YYYY-MM-DD') AS data, estado, categoria, to_char(hora_inicio, 'HH24:MI') AS hi, evento_id
       FROM servicos.agendamentos_food_truck WHERE agendado_por = $1 ORDER BY data`, [u.id])).rows);

  beforeAll(async () => {
    org = await novaOrganizacao();
    await criarLicenca(bancos.plataforma, { organizacaoId: org.id, tipo: 'especial', modulos: ['portal_morador'], validaDe: '2020-01-01' });
    await definirModulo(bancos.plataforma, org.id, 'portal_morador', true);
    admin = { organizacaoId: org.id, usuarioId: org.admin.id };
    const m = await novoUsuario('morador-fixa');
    await adicionarParticipante(app, admin, { email: m.email, papeis: ['morador'] });
    morador = { organizacaoId: org.id, usuarioId: m.id };
  });
  afterAll(fecharBancos);

  it('valida dia, vaga e horário', () => {
    expect(() => validarVagaFixa({ usuarioId: 'x', diaSemana: 0, categoria: 'salgado' })).toThrow(ErroValidacao);
    expect(() => validarVagaFixa({ usuarioId: 'x', diaSemana: 2, categoria: 'salgado', horaInicio: '10:00' })).toThrow('início e o fim');
    expect(() => validarVagaFixa({ usuarioId: 'x', diaSemana: 2, categoria: 'salgado', horaInicio: '20:00', horaFim: '10:00' })).toThrow('depois do início');
    expect(validarVagaFixa({ usuarioId: 'x', diaSemana: 2, categoria: 'livre', horaInicio: '10:00', horaFim: '20:30' })).toEqual({ hi: '10:00', hf: '20:30' });
  });

  it('cria a vaga fixa, marca 8 semanas confirmadas com horário próprio e não duplica', async () => {
    const t = await ficha('Verdureiro Sintético');
    // 2032-03-09 é terça-feira
    await criarVagaFixa(app, admin, { usuarioId: t.id, diaSemana: 2, categoria: 'livre', horaInicio: '10:00', horaFim: '20:30' }, '2032-03-08');
    let v = await visitas(t);
    expect(v).toHaveLength(8);
    expect(v[0]).toMatchObject({ data: '2032-03-09', estado: 'confirmada', categoria: 'livre', hi: '10:00', evento_id: null });
    expect(await comOrganizacao(app, org.id, (c) => gerarVisitasFixas(c, org.id, '2032-03-08'))).toBe(0);

    // Visita cancelada pelo fornecedor não volta.
    await comOrganizacao(app, org.id, (c) => c.query("UPDATE servicos.agendamentos_food_truck SET estado = 'cancelada' WHERE agendado_por = $1 AND data = '2032-03-16'", [t.id]));
    expect(await comOrganizacao(app, org.id, (c) => gerarVisitasFixas(c, org.id, '2032-03-08'))).toBe(0);

    // A janela anda: uma semana depois entra mais uma terça.
    expect(await comOrganizacao(app, org.id, (c) => gerarVisitasFixas(c, org.id, '2032-03-15'))).toBe(1);
    v = await visitas(t);
    expect(v.filter((x) => x.data === '2032-03-16')[0].estado).toBe('cancelada');

    await expect(criarVagaFixa(app, admin, { usuarioId: t.id, diaSemana: 2, categoria: 'livre' }, '2032-03-08')).rejects.toThrow('já tem vaga fixa');
    const lista = await listarVagasFixas(app, admin);
    expect(lista).toHaveLength(1);
    expect(lista[0]).toMatchObject({ nome: 'Verdureiro Sintético', diaSemana: 2, horaInicio: '10:00', horaFim: '20:30' });

    await encerrarVagaFixa(app, admin, lista[0].id);
    expect(await listarVagasFixas(app, admin)).toHaveLength(0);
    expect(await comOrganizacao(app, org.id, (c) => gerarVisitasFixas(c, org.id, '2032-04-30'))).toBe(0);
    const aud = await bancos.dono.query("SELECT acao FROM auditoria.eventos WHERE organizacao_id = $1 AND acao LIKE 'food_truck_vaga_fixa_%'", [org.id]);
    expect(aud.rows.map((l) => l.acao).sort()).toEqual(['food_truck_vaga_fixa_criada', 'food_truck_vaga_fixa_encerrada']);
  });

  it('vaga fixa não recebe e-mail de confirmação nem vira falta automática', async () => {
    const t = await ficha('Fixo Sem Confirmação');
    await criarVagaFixa(app, admin, { usuarioId: t.id, diaSemana: 3, categoria: 'doce' }, '2033-05-01');
    const dia = (await visitas(t))[0].data;
    // Mesmo que a visita fixa fique "agendada", a rotina não manda lembrete nem marca falta.
    await comOrganizacao(app, org.id, (c) => c.query("UPDATE servicos.agendamentos_food_truck SET estado = 'agendada', lembrete_enviado_em = NULL WHERE agendado_por = $1 AND data = $2", [t.id, dia]));
    const enviados: string[] = [];
    await processarPrazos(app, org.id, new Date(`${dia}T23:30:00-03:00`), async (a) => { enviados.push(a.para); });
    expect(enviados).not.toContain(t.email);
    expect((await visitas(t))[0].estado).toBe('agendada');
  });

  it('confirmação por e-mail da vaga fixa começa desligada e a administração liga', async () => {
    const t = await ficha('Fixo Com Confirmação');
    const id = await criarVagaFixa(app, admin, { usuarioId: t.id, diaSemana: 4, categoria: 'salgado' }, '2034-05-01');
    expect((await listarVagasFixas(app, admin)).find((v) => v.id === id)?.confirmacaoEmail).toBe(false);
    const dia = (await visitas(t))[0].data;
    expect((await visitas(t))[0].estado).toBe('confirmada');
    await definirConfirmacaoEmailVagaFixa(app, admin, id, true, '2034-05-01');
    expect((await visitas(t))[0].estado).toBe('agendada');
    const enviados: string[] = [];
    await processarPrazos(app, org.id, new Date(`${dia}T10:30:00-03:00`), async (a) => { enviados.push(a.para); });
    expect(enviados).toContain(t.email);
    await definirConfirmacaoEmailVagaFixa(app, admin, id, false, '2034-05-01');
    expect((await visitas(t)).slice(1).every((v) => v.estado === 'confirmada')).toBe(true);
    await expect(definirConfirmacaoEmailVagaFixa(app, morador, id, true, '2034-05-01')).rejects.toThrow();
  });

  it('liga a visita à ocorrência do evento recorrente do Google', async () => {
    const t = await ficha('Esfiha Sintética');
    await comOrganizacao(app, org.id, (c) => c.query(
      `INSERT INTO servicos.vagas_fixas_food_truck (organizacao_id, usuario_id, dia_semana, categoria, evento_recorrente_id) VALUES ($1, $2, 1, 'salgado', 'abc123')`,
      [org.id, t.id]));
    await comOrganizacao(app, org.id, (c) => gerarVisitasFixas(c, org.id, '2032-03-08'));
    expect((await visitas(t))[0]).toMatchObject({ data: '2032-03-08', evento_id: 'abc123_20320308', hi: null });
  });

  it('só quem gerencia o Food Truck mexe nas vagas fixas', async () => {
    const t = await ficha('Truck Restrito');
    await expect(listarVagasFixas(app, morador)).rejects.toBeInstanceOf(ErroAutorizacao);
    await expect(criarVagaFixa(app, morador, { usuarioId: t.id, diaSemana: 3, categoria: 'salgado' }, '2032-03-08')).rejects.toBeInstanceOf(ErroAutorizacao);
  });
});
