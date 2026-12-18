import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bancos, fecharBancos, novaOrganizacao, novoUsuario } from './apoio.js';
import { comOrganizacao } from '../src/nucleo/db.js';
import { processarPrazos } from '../src/servicos/food_truck_automacao.js';
import { parametrosFoodTruck, PARAMETROS_PADRAO, salvarParametros } from '../src/servicos/food_truck_parametros.js';
import { indicadoresFoodTruck } from '../src/servicos/food_truck_central.js';
import { visitasParaFaltaAdmin } from '../src/servicos/food_truck_admin.js';
import { registrarPresencaAdmin } from '../src/servicos/food_truck_automacao.js';
import { listarVisitasAdmin } from '../src/servicos/food_truck_visitas.js';
import { criarLicenca, definirModulo } from '../src/plataforma/servico.js';

const app = bancos.app;
const as16 = (d: string) => new Date(`${d}T19:00:00Z`); // 16h em Brasília

describe('confirmação de presença só a partir da data configurada', () => {
  let org: Awaited<ReturnType<typeof novaOrganizacao>>;
  let admin: { organizacaoId: string; usuarioId: string };

  async function visita(data: string, estado = 'agendada') {
    const u = await novoUsuario('conf-desde');
    return comOrganizacao(app, org.id, async (c) => (await c.query(
      `INSERT INTO servicos.agendamentos_food_truck (organizacao_id, data, categoria, nome, agendado_por, estado)
       VALUES ($1, $2, 'salgado', 'Truck sintético', $3, $4) RETURNING id`, [org.id, data, u.id, estado])).rows[0].id as string);
  }
  const estado = (id: string) => comOrganizacao(app, org.id, async (c) =>
    (await c.query('SELECT estado, lembrete_enviado_em FROM servicos.agendamentos_food_truck WHERE id = $1', [id])).rows[0]);

  beforeAll(async () => {
    org = await novaOrganizacao();
    await criarLicenca(bancos.plataforma, { organizacaoId: org.id, tipo: 'especial', modulos: ['portal_morador', 'cadastro_basico'], validaDe: '2020-01-01' });
    for (const m of ['portal_morador', 'cadastro_basico']) await definirModulo(bancos.plataforma, org.id, m, true);
    admin = { organizacaoId: org.id, usuarioId: org.admin.id };
    await salvarParametros(app, admin, { ...PARAMETROS_PADRAO, confirmacaoDesde: '2031-02-01' }, '2031-01-01');
  });
  afterAll(fecharBancos);

  it('guarda a data na parametrização', async () => {
    expect((await parametrosFoodTruck(app, org.id)).confirmacaoDesde).toBe('2031-02-01');
  });

  it('antes da data: sem lembrete e sem falta automática', async () => {
    const id = await visita('2031-01-20');
    const r = await processarPrazos(app, org.id, as16('2031-01-20'), async () => {});
    expect(r).toMatchObject({ lembretes: 0, liberadas: 0 });
    expect(await estado(id)).toMatchObject({ estado: 'agendada', lembrete_enviado_em: null });
  });

  it('a partir da data: falta automática volta a valer', async () => {
    const id = await visita('2031-02-03');
    const r = await processarPrazos(app, org.id, as16('2031-02-03'), async () => {});
    expect(r.liberadas).toBe(1);
    expect((await estado(id)).estado).toBe('falta');
  });

  it('confirmadas antes da data não entram como faltas pendentes', async () => {
    await visita('2031-01-28', 'confirmada');
    await visita('2031-02-02', 'confirmada');
    expect((await indicadoresFoodTruck(app, admin, '2031-02-04')).faltasPendentes).toBe(1);
    expect((await visitasParaFaltaAdmin(app, admin, '2031-02-04')).map((v) => v.data)).toEqual(['2031-02-02']);
  });

  it('presença registrada tira a visita de Aguardando tratamento', async () => {
    const id = await visita('2031-02-05', 'confirmada');
    await expect(registrarPresencaAdmin(app, admin, id, '2031-02-04')).rejects.toThrow('não está aguardando');
    const antes = await listarVisitasAdmin(app, admin, '2031-02-06', { situacao: 'aguardando' });
    expect(antes.itens.some((v) => v.id === id)).toBe(true);
    await registrarPresencaAdmin(app, admin, id, '2031-02-06');
    const depois = await listarVisitasAdmin(app, admin, '2031-02-06', { situacao: 'realizada' });
    expect(depois.itens.some((v) => v.id === id)).toBe(true);
    await expect(registrarPresencaAdmin(app, admin, id, '2031-02-06')).rejects.toThrow();
    // Antes do início da confirmação, a visita já conta como realizada.
    const jan = await listarVisitasAdmin(app, admin, '2031-02-04', { situacao: 'aguardando' });
    expect(jan.itens.every((v) => v.data >= '2031-02-01')).toBe(true);
  });
});
