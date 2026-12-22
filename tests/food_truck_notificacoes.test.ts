import { afterAll, describe, it, expect } from 'vitest';
import { bancos, fecharBancos, novaOrganizacao, novoUsuario } from './apoio';
import { comOrganizacao } from '../src/nucleo/db';
import { comporNotificacaoFoodTruck, processarNotificacoesFoodTruck } from '../src/servicos/food_truck_notificacoes';
const base = { id:'teste', destino:'administracao' as const, itens:['Ficha cadastral atualizada'], email:'adm@example.com', nome:'Fornecedor de teste', tentativas:1 };
describe('mensagens de alterações Food Truck', () => {
  it('encaminha ao e-mail institucional e ao portal administrativo', () => {
    const m=comporNotificacaoFoodTruck(base);
    expect(m?.para).toBe(base.email);
    expect(m?.texto).toContain('/admin/food-truck/fornecedores');
  });
  it('comunica o fornecedor quando a administração cancela', () => {
    const m=comporNotificacaoFoodTruck({...base,destino:'fornecedor',itens:['Visita cancelada: 07/01/2027'],email:'fornecedor@example.com'});
    expect(m?.para).toBe('fornecedor@example.com');
    expect(m?.texto).toContain('Visita cancelada: 07/01/2027');
    expect(m?.texto).toContain('/portal/food-truck');
  });
  it('não envia para endereço provisório ou ausente', () => {
    expect(comporNotificacaoFoodTruck({...base,email:'sem@cadastro.invalid'})).toBeNull();
    expect(comporNotificacaoFoodTruck({...base,email:null})).toBeNull();
  });
  it('usa a mesma chave em nova tentativa', () => expect(comporNotificacaoFoodTruck(base)?.idempotencia).toBe('food-truck-notificacao-teste'));
});

describe('integração da fila de notificações com banco isolado', () => {
  afterAll(fecharBancos);
  it('registra os dois sentidos, reúne alterações, conserva falhas e reenvia sem duplicar', async () => {
    const org = await novaOrganizacao();
    const u = await novoUsuario('notificacao');
    const email = u.email.replace('@teste.invalid','@example.com');
    await bancos.dono.query('UPDATE identidade.usuarios SET email=$2 WHERE id=$1',[u.id,email]);
    await comOrganizacao(bancos.app,org.id,async c => {
      await c.query(`INSERT INTO servicos.parametros_food_truck(organizacao_id,vagas_salgado,vagas_doce,vagas_livre,visitas_semana,visitas_mes,hora_inicio,hora_fim,hora_limite,meses_falta_1,meses_falta_2,meses_falta_3,cancela_a_partir,email_notificacoes_admin)
      VALUES($1,2,1,1,1,4,18,22,17,1,3,6,2,'admin@example.com')
      ON CONFLICT(organizacao_id) DO UPDATE SET email_notificacoes_admin=EXCLUDED.email_notificacoes_admin`,[org.id]);
      await c.query(`INSERT INTO servicos.fichas_food_truck(organizacao_id,usuario_id,situacao_cadastro,nome,tipo_comida,descricao,whatsapp)
       VALUES($1,$2,'aprovado','Fornecedor sintético','salgado','Descrição','11999990000')`,[org.id,u.id]);
    });
    const visita = await comOrganizacao(bancos.app,org.id,async c => {
      await c.query("SELECT set_config('app.food_truck_notificacao','fornecedor',true)");
      await c.query("UPDATE servicos.fichas_food_truck SET whatsapp='11999990001' WHERE organizacao_id=$1 AND usuario_id=$2",[org.id,u.id]);
      const r = await c.query(`INSERT INTO servicos.agendamentos_food_truck(organizacao_id,data,categoria,nome,agendado_por)
        VALUES($1,'2030-01-04','salgado','Fornecedor sintético',$2) RETURNING id`,[org.id,u.id]);
      return r.rows[0].id;
    });
    await comOrganizacao(bancos.app,org.id,async c => {
      await c.query("SELECT set_config('app.food_truck_notificacao','administracao',true)");
      await c.query("UPDATE servicos.agendamentos_food_truck SET estado='cancelada' WHERE organizacao_id=$1 AND id=$2",[org.id,visita]);
    });
    const l = await comOrganizacao(bancos.app,org.id,c=>c.query('SELECT destino,itens FROM servicos.notificacoes_food_truck WHERE organizacao_id=$1 ORDER BY destino',[org.id]));
    expect(l.rows).toEqual([
      {destino:'administracao',itens:['Ficha cadastral atualizada','Visita agendada: 04/01/2030']},
      {destino:'fornecedor',itens:['Visita cancelada: 04/01/2030']}
    ]);
    const primeira = await processarNotificacoesFoodTruck(bancos.app,org.id,async()=>{throw new Error('Falha simulada')});
    expect(primeira).toEqual({enviados:0,pendentes:2});
    await comOrganizacao(bancos.app,org.id,c=>c.query('UPDATE servicos.notificacoes_food_truck SET proxima_tentativa=now() WHERE organizacao_id=$1',[org.id]));
    const destinos:string[]=[];
    const segunda=await processarNotificacoesFoodTruck(bancos.app,org.id,async m=>{destinos.push(m.para)});
    expect(segunda).toEqual({enviados:2,pendentes:0});
    expect(destinos.sort()).toEqual(['admin@example.com',email].sort());
    expect(await processarNotificacoesFoodTruck(bancos.app,org.id,async()=>{throw new Error('Duplicado')})).toEqual({enviados:0,pendentes:0});
  });
});
