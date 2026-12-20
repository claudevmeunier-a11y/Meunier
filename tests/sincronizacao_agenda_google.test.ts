import { afterAll,describe,it,expect } from 'vitest';
import { bancos,fecharBancos,novaOrganizacao } from './apoio';
import { sincronizarAgendaGoogle } from '../src/servicos/sincronizacao_agenda_google';
import type { EventoArquivo } from '../src/servicos/importacao_agenda_google';

afterAll(fecharBancos);
const evento=(id:string,titulo:string,data='2030-08-10'):EventoArquivo=>({
  evento_id:id,data,titulo,inicio_original:data+'T18:00:00-03:00',fim_original:data+'T22:00:00-03:00',
  hora_inicio:'18:00',hora_fim:'22:00',descricao:null,local:null,color_id:'5',origem:null,recorrencia_id:null,
  agenda:'food_truck',categoria:'salgado',fornecedor_id:null,
});

describe('sincronização segura Google Agenda',()=>{
  it('atualiza eventos e desativa cancelados sem apagar o histórico',async()=>{
    const org=await novaOrganizacao();
    await bancos.dono.query(`INSERT INTO servicos.agenda_google_arquivo
      (organizacao_id,calendar_id,evento_id,data,titulo,inicio_original,agenda,categoria,importado_por)
      VALUES ($1,'dae7d1550b615120ecb2042a0c7e841c97379e45e6ed7758888a95ed2c844eb4@group.calendar.google.com',
      'antigo','2030-08-10','Antes','2030-08-10','food_truck','salgado',$2)`,[org.id,org.admin.id]);
    const buscar=async()=>[evento('novo','Depois')];
    const r=await sincronizarAgendaGoogle(bancos.app,org.id,'2030-08-10','2030-08-10',buscar);
    expect(r).toMatchObject({lidos:1,desativados:1,atualizados:1});
    const rows=await bancos.dono.query('SELECT evento_id,ativo,titulo FROM servicos.agenda_google_arquivo WHERE organizacao_id=$1 ORDER BY evento_id',[org.id]);
    expect(rows.rows).toMatchObject([{evento_id:'antigo',ativo:false},{evento_id:'novo',ativo:true,titulo:'Depois'}]);
    await sincronizarAgendaGoogle(bancos.app,org.id,'2030-08-10','2030-08-10',async()=>[evento('novo','Alterado')]);
    const atual=await bancos.dono.query("SELECT titulo FROM servicos.agenda_google_arquivo WHERE organizacao_id=$1 AND evento_id='novo'",[org.id]);
    expect(atual.rows[0].titulo).toBe('Alterado');
  });
  it('não altera os registros quando o Google falha',async()=>{
    const org=await novaOrganizacao();
    await bancos.dono.query(`INSERT INTO servicos.agenda_google_arquivo
      (organizacao_id,calendar_id,evento_id,data,titulo,inicio_original,agenda,categoria,importado_por)
      VALUES ($1,'dae7d1550b615120ecb2042a0c7e841c97379e45e6ed7758888a95ed2c844eb4@group.calendar.google.com',
      'mantido','2030-08-10','Preservar','2030-08-10','food_truck','salgado',$2)`,[org.id,org.admin.id]);
    await expect(sincronizarAgendaGoogle(bancos.app,org.id,'2030-08-10','2030-08-10',async()=>{throw new Error('Google indisponível');})).rejects.toThrow('Google indisponível');
    const r=await bancos.dono.query("SELECT ativo FROM servicos.agenda_google_arquivo WHERE organizacao_id=$1 AND evento_id='mantido'",[org.id]);
    expect(r.rows[0].ativo).toBe(true);
  });
});
