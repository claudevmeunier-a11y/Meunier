import { afterAll, describe, expect, it } from 'vitest';
import { bancos, fecharBancos, novaOrganizacao, novoUsuario } from './apoio.js';
import { adicionarParticipante } from '../src/identidade/participacoes.js';
import { criarLicenca, definirModulo } from '../src/plataforma/servico.js';
import { agendaDoMes, agendarFoodTruck, reservasDaFilaNoDia, vagasDoMes } from '../src/servicos/food_truck.js';

afterAll(fecharBancos);

describe('agendamento do Food Truck: dados da tela', () => {
  it('mesma data dá a mensagem própria; reserva da fila conta como ocupada no calendário', async () => {
    const org = await novaOrganizacao();
    await criarLicenca(bancos.plataforma, { organizacaoId: org.id, tipo: 'especial', modulos: ['portal_morador'], validaDe: '2020-01-01' });
    await definirModulo(bancos.plataforma, org.id, 'portal_morador', true);
    const ft = await novoUsuario('ft');
    await adicionarParticipante(bancos.app, { organizacaoId: org.id, usuarioId: org.admin.id }, { email: ft.email, papeis: ['food_truck'] });
    const data = '2030-05-14';
    await agendarFoodTruck(bancos.app, org.id, { data, categoria: 'salgado', nome: 'Truck A', agendadoPor: ft.id });
    await expect(agendarFoodTruck(bancos.app, org.id, { data, categoria: 'salgado', nome: 'Truck A', agendadoPor: ft.id })).rejects.toThrow('Você já possui uma visita agendada nesta data.');

    const outro = await novoUsuario('ft2');
    await bancos.dono.query(
      `INSERT INTO servicos.fila_espera_food_truck (organizacao_id, data, categoria, usuario_id, estado, convocada_em, prazo_em) VALUES ($1, $2, 'salgado', $3, 'convocada', now(), now() + interval '1 hour')`,
      [org.id, data, outro.id],
    );
    // Agenda do mês: a própria visita traz id e situação (para cancelar); a dos outros não expõe o id.
    const deOutro = await agendaDoMes(bancos.app, org.id, outro.id, 2030, 5);
    expect(deOutro[0]).toMatchObject({ nome: 'Truck A', minha: false, estado: 'agendada', id: null });
    const minha = await agendaDoMes(bancos.app, org.id, ft.id, 2030, 5);
    expect(minha[0]!.id).toMatch(/^[0-9a-f-]{36}$/);
    expect(await reservasDaFilaNoDia(bancos.app, org.id, data)).toEqual({ salgado: 1, doce: 0, livre: 0 });
    expect((await vagasDoMes(bancos.app, org.id, 2030, 5))[data]).toEqual({ salgado: 0, doce: 1, livre: 1 });
    // Prazo vencido: a reserva deixa de contar.
    await bancos.dono.query(`UPDATE servicos.fila_espera_food_truck SET prazo_em = now() - interval '1 minute' WHERE organizacao_id = $1`, [org.id]);
    expect((await vagasDoMes(bancos.app, org.id, 2030, 5))[data]!.salgado).toBe(1);
  });
});
