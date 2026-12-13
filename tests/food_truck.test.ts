import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bancos, fecharBancos, novaOrganizacao, novoUsuario } from './apoio.js';
import { agendarFoodTruck, vagasDoDia } from '../src/servicos/food_truck.js';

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
    await agendarFoodTruck(app, org.id, { data, categoria: 'salgado', nome: 'Truck A', agendadoPor: quem.id });
    await agendarFoodTruck(app, org.id, { data, categoria: 'salgado', nome: 'Truck B', agendadoPor: quem.id });
    await expect(
      agendarFoodTruck(app, org.id, { data, categoria: 'salgado', nome: 'Truck C', agendadoPor: quem.id }),
    ).rejects.toThrow('completa');
    expect((await vagasDoDia(app, org.id, data)).salgado).toBe(0);
  });

  it('categorias são independentes e cada dia tem seu limite', async () => {
    const data = '2030-03-11';
    await agendarFoodTruck(app, org.id, { data, categoria: 'doce', nome: 'Doce', agendadoPor: quem.id });
    expect(await vagasDoDia(app, org.id, data)).toEqual({ salgado: 2, doce: 0, livre: 1 });
    await agendarFoodTruck(app, org.id, { data: '2030-03-12', categoria: 'doce', nome: 'Doce', agendadoPor: quem.id });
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
  it('desfaz a marcação quando a agenda falha e guarda o id do evento quando funciona', async () => {
    const org = await novaOrganizacao();
    const quem = await novoUsuario('foodtruck_evento');
    const data = '2030-05-02';
    await expect(
      agendarFoodTruck(app, org.id, {
        data, categoria: 'doce', nome: 'Falha', agendadoPor: quem.id,
        criarEvento: async () => { throw new Error('agenda fora'); },
      }),
    ).rejects.toThrow('agenda fora');
    expect((await vagasDoDia(app, org.id, data)).doce).toBe(1);

    await agendarFoodTruck(app, org.id, {
      data, categoria: 'doce', nome: 'Ok', agendadoPor: quem.id,
      criarEvento: async () => 'evt-1',
    });
    const r = await bancos.dono.query('SELECT evento_id FROM servicos.agendamentos_food_truck WHERE nome = $1', ['Ok']);
    expect(r.rows[0].evento_id).toBe('evt-1');
  });
});

afterAll(fecharBancos);
