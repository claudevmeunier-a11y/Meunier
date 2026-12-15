import { afterAll, describe, expect, it } from 'vitest';
import { bancos, fecharBancos, novaOrganizacao, novoUsuario } from './apoio.js';
import { comOrganizacao } from '../src/nucleo/db.js';
import { adicionarParticipante } from '../src/identidade/participacoes.js';
import { criarLicenca, definirModulo } from '../src/plataforma/servico.js';
import { agendarFoodTruck } from '../src/servicos/food_truck.js';
import { cancelarVisita } from '../src/servicos/food_truck_automacao.js';

afterAll(fecharBancos);

describe('Food Truck: remarcar na mesma semana depois de cancelar', () => {
  it('cancelada não conta no limite semanal; liberada e falta continuam contando', async () => {
    const org = await novaOrganizacao();
    await criarLicenca(bancos.plataforma, { organizacaoId: org.id, tipo: 'especial', modulos: ['portal_morador'], validaDe: '2020-01-01' });
    await definirModulo(bancos.plataforma, org.id, 'portal_morador', true);
    const ft = await novoUsuario('ft-remarcar');
    await adicionarParticipante(bancos.app, { organizacaoId: org.id, usuarioId: org.admin.id }, { email: ft.email, papeis: ['food_truck'] });

    // Semana de domingo 2035-07-01 a sábado 2035-07-07.
    const id = await agendarFoodTruck(bancos.app, org.id, { data: '2035-07-03', categoria: 'salgado', nome: 'Truck', agendadoPor: ft.id });
    await expect(agendarFoodTruck(bancos.app, org.id, { data: '2035-07-05', categoria: 'salgado', nome: 'Truck', agendadoPor: ft.id })).rejects.toThrow('1 visita por semana');
    await cancelarVisita(bancos.app, org.id, id, ft.id, new Date('2035-07-01T12:00:00Z'), async () => {});
    const novo = await agendarFoodTruck(bancos.app, org.id, { data: '2035-07-05', categoria: 'salgado', nome: 'Truck', agendadoPor: ft.id });
    expect(novo).toBeTruthy();

    // Visita liberada (não confirmou até as 16h) continua contando na semana.
    await comOrganizacao(bancos.app, org.id, (c) => c.query(`UPDATE servicos.agendamentos_food_truck SET estado = 'liberada' WHERE id = $1`, [novo]));
    await expect(agendarFoodTruck(bancos.app, org.id, { data: '2035-07-06', categoria: 'salgado', nome: 'Truck', agendadoPor: ft.id })).rejects.toThrow('1 visita por semana');
  });
});
