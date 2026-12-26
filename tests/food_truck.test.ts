import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bancos, fecharBancos, novaOrganizacao, novoUsuario } from './apoio.js';
import { agendarFoodTruck, motivoLimiteAgendamentoFoodTruck, vagasDoDia } from '../src/servicos/food_truck.js';

import { parametrosFoodTruck } from '../src/servicos/food_truck_parametros.js';

const app = bancos.app;

describe('agendamento de Food Truck', () => {
  let org: Awaited<ReturnType<typeof novaOrganizacao>>;
  let quem: { id: string };

  beforeAll(async () => {
    org = await novaOrganizacao();
    quem = await novoUsuario('foodtruck');
  });

  it('aceita até o limite por categoria e recusa o excedente', async () => {
    const data = '2030-03-10';
    const a = await novoUsuario('ft_lim_a');
    const b = await novoUsuario('ft_lim_b');
    const c = await novoUsuario('ft_lim_c');
    await agendarFoodTruck(app, org.id, { data, categoria: 'salgado', nome: 'Truck A', agendadoPor: a.id });
    await agendarFoodTruck(app, org.id, { data, categoria: 'salgado', nome: 'Truck B', agendadoPor: b.id });
    await expect(
      agendarFoodTruck(app, org.id, { data, categoria: 'salgado', nome: 'Truck C', agendadoPor: c.id }),
    ).rejects.toThrow('Não há vaga disponível');
    expect((await vagasDoDia(app, org.id, data)).salgado).toBe(0);
  });

  it('categorias são independentes e cada dia tem seu limite', async () => {
    const data = '2030-03-11';
    const d = await novoUsuario('ft_cat_d');
    const e = await novoUsuario('ft_cat_e');
    await agendarFoodTruck(app, org.id, { data, categoria: 'doce', nome: 'Doce', agendadoPor: d.id });
    expect(await vagasDoDia(app, org.id, data)).toEqual({ salgado: 2, doce: 0, livre: 1 });
    await agendarFoodTruck(app, org.id, { data: '2030-03-12', categoria: 'doce', nome: 'Doce', agendadoPor: e.id });
  });

  it('visita cancelada não conta no limite da semana (pode remarcar)', async () => {
    const o = await novaOrganizacao();
    const pessoa = await novoUsuario('ft_cancelada');
    await agendarFoodTruck(app, o.id, { data: '2030-03-12', categoria: 'livre', nome: 'Canc', agendadoPor: pessoa.id });
    await bancos.dono.query("UPDATE servicos.agendamentos_food_truck SET estado = 'cancelada' WHERE nome = 'Canc'");
    await expect(
      agendarFoodTruck(app, o.id, { data: '2030-03-14', categoria: 'livre', nome: 'Outra', agendadoPor: pessoa.id }),
    ).resolves.toBeTruthy();
  });

  it('limita a 1 visita por semana (domingo a sábado), sem teto mensal', async () => {
    const o = await novaOrganizacao();
    const pessoa = await novoUsuario('ft_semana');
    // 2030-03-10 é domingo: a semana vai de 10 a 16 de março.
    await agendarFoodTruck(app, o.id, { data: '2030-03-11', categoria: 'livre', nome: 'Sem1', agendadoPor: pessoa.id });
    await expect(
      agendarFoodTruck(app, o.id, { data: '2030-03-16', categoria: 'livre', nome: 'Sem1b', agendadoPor: pessoa.id }),
    ).rejects.toThrow('nesta semana');
    // Semana de 17 a 23 de março: pode.
    await agendarFoodTruck(app, o.id, { data: '2030-03-17', categoria: 'livre', nome: 'Sem2', agendadoPor: pessoa.id });
    // Mais duas visitas em março, em semanas diferentes: 1 de março e 24 de março. Total: 4 no mês.
    await agendarFoodTruck(app, o.id, { data: '2030-03-01', categoria: 'livre', nome: 'Mes1', agendadoPor: pessoa.id });
    await agendarFoodTruck(app, o.id, { data: '2030-03-24', categoria: 'livre', nome: 'Mes2', agendadoPor: pessoa.id });
    // Quinta visita em março (31/3): nova semana, mesmo mês.
    await expect(
      agendarFoodTruck(app, o.id, { data: '2030-03-31', categoria: 'livre', nome: 'Mes3', agendadoPor: pessoa.id }),
    ).resolves.toBeTruthy();
    // Março de 2030 atravessa seis semanas civis: a semana de 3/3 também está livre.
    await expect(agendarFoodTruck(app, o.id, { data: '2030-03-03', categoria: 'livre', nome: 'Mes4', agendadoPor: pessoa.id })).resolves.toBeTruthy();
    // Abril começa na mesma semana de 31/03; mudar o mês não libera outra reserva.
    await expect(agendarFoodTruck(app, o.id, { data: '2030-04-01', categoria: 'livre', nome: 'Abr1', agendadoPor: pessoa.id })).rejects.toThrow('nesta semana');
    await expect(agendarFoodTruck(app, o.id, { data: '2030-04-07', categoria: 'livre', nome: 'Abr2', agendadoPor: pessoa.id })).resolves.toBeTruthy();
  });

  it('consulta o mesmo aviso da interface inclusive em semana que atravessa dois meses', async () => {
    const o = await novaOrganizacao();
    const pessoa = await novoUsuario('ft_aviso_semana');
    const par = await parametrosFoodTruck(app, o.id);
    const data = '2030-04-30';
    const id = await agendarFoodTruck(app, o.id, { data, categoria: 'livre', nome: 'Visita semana', agendadoPor: pessoa.id });
    expect(await motivoLimiteAgendamentoFoodTruck(app, o.id, pessoa.id, '2030-05-01', par)).toContain('nesta semana');
    expect(await motivoLimiteAgendamentoFoodTruck(app, o.id, pessoa.id, '2030-05-05', par)).toBeNull();
    expect(await motivoLimiteAgendamentoFoodTruck(app, o.id, pessoa.id, data, par)).toContain('nesta data');
    await bancos.dono.query("UPDATE servicos.agendamentos_food_truck SET estado = 'cancelada' WHERE id = $1", [id]);
    expect(await motivoLimiteAgendamentoFoodTruck(app, o.id, pessoa.id, '2030-05-01', par)).toBeNull();
  });

  it('recusa data, categoria e nome inválidos', async () => {
    const base = { nome: 'X', agendadoPor: quem.id };
    await expect(agendarFoodTruck(app, org.id, { ...base, data: '10/03/2030', categoria: 'doce' })).rejects.toThrow('Data inválida');
    await expect(agendarFoodTruck(app, org.id, { ...base, data: '2030-03-10', categoria: 'outra' as 'doce' })).rejects.toThrow('Categoria');
    await expect(agendarFoodTruck(app, org.id, { ...base, nome: '  ', data: '2030-03-10', categoria: 'doce' })).rejects.toThrow('nome');
  });

  it('não mostra agendamentos de outra organização', async () => {
    const outra = await novaOrganizacao();
    expect((await vagasDoDia(app, outra.id, '2030-03-10')).salgado).toBe(2);
  });
});

describe('agendamento com evento na agenda', () => {
  it('mantém a marcação quando a agenda falha e guarda o id do evento quando funciona', async () => {
    const org = await novaOrganizacao();
    const quem = await novoUsuario('foodtruck_evento');
    const data = '2030-05-02';
    const semEvento = await agendarFoodTruck(app, org.id, {
      data, categoria: 'doce', nome: 'Falha', agendadoPor: quem.id,
      criarEvento: async () => { throw new Error('agenda fora'); },
    });
    const pendente = await bancos.dono.query('SELECT evento_id FROM servicos.agendamentos_food_truck WHERE id = $1', [semEvento]);
    expect(pendente.rows[0].evento_id).toBeNull();
    expect((await vagasDoDia(app, org.id, data)).doce).toBe(0);

    await agendarFoodTruck(app, org.id, {
      data: '2030-05-09', categoria: 'doce', nome: 'Ok', agendadoPor: quem.id,
      criarEvento: async () => 'evt-1',
    });
    const r = await bancos.dono.query('SELECT evento_id FROM servicos.agendamentos_food_truck WHERE nome = $1', ['Ok']);
    expect(r.rows[0].evento_id).toBe('evt-1');
  });
});

afterAll(fecharBancos);
