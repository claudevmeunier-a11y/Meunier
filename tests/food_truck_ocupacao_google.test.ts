import { afterAll, describe, expect, it } from 'vitest';
import { bancos, fecharBancos, novaOrganizacao, novoUsuario } from './apoio';
import { agendaDoMes, agendarFoodTruck, vagasDoDia, vagasDoMes } from '../src/servicos/food_truck';

afterAll(fecharBancos);

describe('disponibilidade integrada com a agenda Google', () => {
  it('não desconta fornecedores especiais nem os mostra na agenda dos fornecedores', async () => {
    const org = await novaOrganizacao();
    const especial = await novoUsuario('especial-cido');
    const comum = await novoUsuario('comum');
    const dia = '2030-07-22';
    await agendarFoodTruck(bancos.app, org.id, { data: dia, categoria: 'livre', nome: 'Cido Verdureiro', agendadoPor: especial.id });
    await bancos.dono.query(`INSERT INTO servicos.agenda_google_arquivo
        (organizacao_id, calendar_id, evento_id, data, titulo, inicio_original, agenda, categoria, importado_por)
        VALUES ($1, 'agenda-oficial', 'especial-pamonha', $2::date, '🌽 Cícero da Pamonha', ($2::date)::text, 'food_truck', 'salgado', $3)`,
        [org.id, dia, org.admin.id]);
    expect(await vagasDoDia(bancos.app, org.id, dia)).toEqual({ salgado: 2, doce: 1, livre: 1 });
    expect((await vagasDoMes(bancos.app, org.id, 2030, 7))[dia]).toEqual({ salgado: 2, doce: 1, livre: 1 });
    expect((await agendaDoMes(bancos.app, org.id, comum.id, 2030, 7)).filter(v => v.data === dia)).toEqual([]);
    const administracao = (await agendaDoMes(bancos.app, org.id, org.admin.id, 2030, 7, true)).filter(v => v.data === dia);
    expect(administracao).toHaveLength(2);
    await agendarFoodTruck(bancos.app, org.id, { data: dia, categoria: 'livre', nome: 'Pamonha da Maria', agendadoPor: comum.id });
    expect((await vagasDoDia(bancos.app, org.id, dia)).livre).toBe(0);
    expect((await agendaDoMes(bancos.app, org.id, comum.id, 2030, 7)).map(v => v.nome)).toEqual(['Pamonha da Maria']);
  });
  it('desconta os eventos arquivados nas bolinhas e impede marcar uma vaga já ocupada', async () => {
    const org = await novaOrganizacao();
    const a = await novoUsuario('google-a');
    const b = await novoUsuario('google-b');
    const c = await novoUsuario('google-c');
    const registrar = async (id: string, dia: string, categoria: string, fornecedor: string | null = null) =>
      bancos.dono.query(`INSERT INTO servicos.agenda_google_arquivo
        (organizacao_id, calendar_id, evento_id, data, titulo, inicio_original, agenda, categoria, fornecedor_id, importado_por)
        VALUES ($1,'agenda-oficial',$2,$3::date,'Food Truck sintético',($3::date)::text,'food_truck',$4,$5,$6)`,
        [org.id,id,dia,categoria,fornecedor,org.admin.id]);

    await registrar('evento-a','2030-07-10','salgado',a.id);
    await registrar('evento-b','2030-07-10','salgado',b.id);
    await registrar('evento-doce','2030-07-10','doce',null);
    expect(await vagasDoDia(bancos.app,org.id,'2030-07-10')).toEqual({salgado:0,doce:0,livre:1});
    expect((await vagasDoMes(bancos.app,org.id,2030,7))['2030-07-10'])
      .toEqual({salgado:0,doce:0,livre:1});
    await expect(agendarFoodTruck(bancos.app,org.id,{
      data:'2030-07-10',categoria:'salgado',nome:'Terceiro',agendadoPor:c.id,
    })).rejects.toThrow('Não há vaga disponível');

    await agendarFoodTruck(bancos.app,org.id,{data:'2030-07-11',categoria:'salgado',nome:'Original',agendadoPor:a.id});
    await registrar('evento-mesmo-fornecedor','2030-07-11','salgado',a.id);
    expect((await vagasDoDia(bancos.app,org.id,'2030-07-11')).salgado).toBe(1);
    await registrar('evento-duplicado-1','2030-07-12','salgado',b.id);
    await registrar('evento-duplicado-2','2030-07-12','salgado',b.id);
    expect((await vagasDoDia(bancos.app,org.id,'2030-07-12')).salgado).toBe(1);

    // Cancelamento no portal libera a vaga mesmo quando o arquivo preserva o evento antigo.
    await agendarFoodTruck(bancos.app,org.id,{data:'2030-07-20',categoria:'doce',nome:'Cancelado',agendadoPor:a.id,criarEvento:async()=> 'evento-cancelado'});
    await registrar('evento-cancelado','2030-07-20','doce',a.id);
    await bancos.dono.query("UPDATE servicos.agendamentos_food_truck SET estado='cancelada' WHERE organizacao_id=$1 AND evento_id='evento-cancelado'",[org.id]);
    expect((await vagasDoDia(bancos.app,org.id,'2030-07-20')).doce).toBe(1);
  });
});
