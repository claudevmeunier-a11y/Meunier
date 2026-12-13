import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bancos, fecharBancos, novaOrganizacao, novoUsuario } from './apoio.js';
import { lerFicha, salvarFicha, descricaoEvento, validarFicha } from '../src/servicos/food_truck_ficha.js';
import { agendarFoodTruck, vagasDoDia } from '../src/servicos/food_truck.js';

const app = bancos.app;

describe('ficha do Food Truck', () => {
  let org: Awaited<ReturnType<typeof novaOrganizacao>>;
  let pessoa: { id: string };

  beforeAll(async () => {
    org = await novaOrganizacao();
    pessoa = await novoUsuario('ficha_ft');
  });
  afterAll(fecharBancos);

  it('valida os campos da ficha', () => {
    expect(() => validarFicha({ nome: '', tipoComida: 'doce', descricao: 'x', whatsapp: '19999999999' })).toThrow('nome');
    expect(() => validarFicha({ nome: 'A', tipoComida: 'outra', descricao: 'x', whatsapp: '19999999999' })).toThrow('tipo');
    expect(() => validarFicha({ nome: 'A', tipoComida: 'doce', descricao: '', whatsapp: '19999999999' })).toThrow('vende');
    expect(() => validarFicha({ nome: 'A', tipoComida: 'doce', descricao: 'x', whatsapp: '123' })).toThrow('WhatsApp');
  });

  it('salva, atualiza e lê a ficha da própria pessoa', async () => {
    expect(await lerFicha(app, org.id, pessoa.id)).toBeNull();
    await salvarFicha(app, org.id, pessoa.id, { nome: 'Truck Azul', tipoComida: 'salgado', descricao: 'Coxinha', whatsapp: '19999990000' });
    await salvarFicha(app, org.id, pessoa.id, { nome: 'Truck Azul', tipoComida: 'doce', descricao: 'Brigadeiro', whatsapp: '19999990000' });
    const f = await lerFicha(app, org.id, pessoa.id);
    expect(f).toEqual({ nome: 'Truck Azul', tipoComida: 'doce', descricao: 'Brigadeiro', whatsapp: '19999990000', cardapioUrl: null });
    expect(descricaoEvento(f!)).toContain('https://wa.me/5519999990000');
  });

  it('o agendamento usa a categoria da ficha e respeita o limite', async () => {
    const data = '2030-07-01';
    const f = (await lerFicha(app, org.id, pessoa.id))!;
    await agendarFoodTruck(app, org.id, { data, categoria: f.tipoComida, nome: f.nome, agendadoPor: pessoa.id });
    expect((await vagasDoDia(app, org.id, data)).doce).toBe(0);
  });

  it('a ficha de uma organização não aparece em outra', async () => {
    const outra = await novaOrganizacao();
    expect(await lerFicha(app, outra.id, pessoa.id)).toBeNull();
  });
});
