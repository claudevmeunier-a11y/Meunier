import { afterAll, describe, expect, it } from 'vitest';
import { bancos, fecharBancos, novaOrganizacao, novoUsuario } from './apoio';
import { comOrganizacao } from '../src/nucleo/db';
import { criarLicenca, definirModulo } from '../src/plataforma/servico';
import { vigiarAgendaFoodTruck } from '../src/servicos/food_truck_vigia';

afterAll(fecharBancos);

describe('vigia da agenda do Food Truck', () => {
  it('aponta excesso, pendências e dias vagos; exige permissão e isola a organização', async () => {
    const org = await novaOrganizacao(), outra = await novaOrganizacao();
    for (const o of [org, outra]) {
      await criarLicenca(bancos.plataforma, { organizacaoId: o.id, tipo: 'especial', modulos: ['portal_morador'], validaDe: '2020-01-01' });
      await definirModulo(bancos.plataforma, o.id, 'portal_morador', true);
    }
    const ctx = { organizacaoId: org.id, usuarioId: org.admin.id };
    // Padrão: 1 vaga de doce por dia.
    for (const nome of ['Doce A', 'Doce B']) {
      const u = await novoUsuario('vigia');
      await comOrganizacao(bancos.app, org.id, (c) => c.query(
        `INSERT INTO servicos.agendamentos_food_truck (organizacao_id, data, categoria, nome, agendado_por, estado)
         VALUES ($1, '2030-06-10', 'doce', $2, $3, 'agendada')`, [org.id, nome, u.id]));
    }
    const alertas = await vigiarAgendaFoodTruck(bancos.app, ctx, '2030-06-10');
    const de = (tipo: string) => alertas.filter((a) => a.tipo === tipo);
    expect(de('excesso')).toHaveLength(1);
    expect(de('fora_google')).toHaveLength(2);
    expect(de('sem_confirmacao')).toHaveLength(2);
    expect(de('dia_vago')).toHaveLength(13);

    const vizinha = await vigiarAgendaFoodTruck(bancos.app, { organizacaoId: outra.id, usuarioId: outra.admin.id }, '2030-06-10');
    expect(vizinha.filter((a) => a.tipo !== 'dia_vago')).toEqual([]);
    const estranho = await novoUsuario('vigia-sem');
    await expect(vigiarAgendaFoodTruck(bancos.app, { organizacaoId: org.id, usuarioId: estranho.id }, '2030-06-10')).rejects.toThrow();
  });
});
