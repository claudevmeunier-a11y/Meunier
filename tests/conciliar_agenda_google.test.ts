import { afterAll, afterEach, describe, expect, it, vi } from 'vitest';
import { generateKeyPairSync } from 'node:crypto';
import { bancos, fecharBancos, novaOrganizacao, novoUsuario } from './apoio';
import { comOrganizacao } from '../src/nucleo/db';
import { arquivarAgenda, listarArquivoGoogle } from '../src/servicos/importacao_agenda_google';
import { conciliarReservas, previaConciliacao } from '../src/servicos/conciliar_agenda_google';
import { vagasDoDia } from '../src/servicos/food_truck';
import { criarLicenca, definirModulo } from '../src/plataforma/servico';

const chave = generateKeyPairSync('rsa',{modulusLength:2048,privateKeyEncoding:{type:'pkcs8',format:'pem'},publicKeyEncoding:{type:'spki',format:'pem'}}).privateKey;
afterEach(()=>{vi.unstubAllGlobals();vi.unstubAllEnvs();});
afterAll(fecharBancos);
describe('migração de histórico e conciliação das visitas',()=>{
  it('arquiva sem duplicar, não cria presença antiga e reserva vaga futura somente após revisão',async()=>{
    const org=await novaOrganizacao(), u=await novoUsuario('import-truck'), outro=await novoUsuario('sem-permissao');
    const ctx={organizacaoId:org.id,usuarioId:org.admin.id};
    await criarLicenca(bancos.plataforma,{organizacaoId:org.id,tipo:'especial',modulos:['cadastro_basico'],validaDe:'2020-01-01'});
    await definirModulo(bancos.plataforma,org.id,'cadastro_basico',true);
    await comOrganizacao(bancos.app,org.id,c=>c.query(
      `INSERT INTO servicos.fichas_food_truck(organizacao_id,usuario_id,nome,tipo_comida,descricao,whatsapp,responsavel_nome)
       VALUES($1,$2,'Truck Importado','salgado','Sintético','11999990000','Responsável')`,[org.id,u.id]));
    const eventos=[
      {id:'antigo',summary:'🍔 Truck Importado',colorId:'5',start:{dateTime:'2024-06-09T18:00:00-03:00'},end:{dateTime:'2024-06-09T22:00:00-03:00'}},
      {id:'futuro',summary:'🍔 Truck Importado',colorId:'5',start:{dateTime:'2030-06-09T18:00:00-03:00'},end:{dateTime:'2030-06-09T22:00:00-03:00'}}
    ];
    vi.stubEnv('GOOGLE_AGENDA_CREDENCIAIS',JSON.stringify({client_email:'x@teste.invalid',private_key:chave,token_uri:'https://oauth.teste.invalid/token'}));
    vi.stubGlobal('fetch',async (url:string|URL)=>{
      if(String(url).startsWith('https://oauth.teste.invalid'))return new Response(JSON.stringify({access_token:'t'}));
      return new Response(JSON.stringify({items:eventos}));
    });
    expect(await arquivarAgenda(bancos.app,ctx,'2024-01-01','2030-12-31',2)).toEqual({total:2,novos:2});
    expect(await arquivarAgenda(bancos.app,ctx,'2024-01-01','2030-12-31',2)).toEqual({total:2,novos:0});
    expect((await listarArquivoGoogle(bancos.app,ctx,'2024-01-01','2030-12-31')).length).toBe(2);
    expect((await previaConciliacao(bancos.app,ctx,'2024-01-01','2030-12-31')).eventos.map(e=>e.evento_id)).toEqual(['futuro']);
    expect(await vagasDoDia(bancos.app,org.id,'2030-06-09')).toMatchObject({salgado:1});
    await expect(conciliarReservas(bancos.app,ctx,[{eventoId:'antigo',fornecedorId:u.id,categoria:'salgado'}])).rejects.toThrow();
    await expect(conciliarReservas(bancos.app,{organizacaoId:org.id,usuarioId:outro.id},[{eventoId:'futuro',fornecedorId:u.id,categoria:'salgado'}])).rejects.toThrow();
    expect(await conciliarReservas(bancos.app,ctx,[{eventoId:'futuro',fornecedorId:u.id,categoria:'salgado'}])).toBe(1);
    expect(await vagasDoDia(bancos.app,org.id,'2030-06-09')).toMatchObject({salgado:1});
    const v=await comOrganizacao(bancos.app,org.id,c=>c.query('SELECT evento_id,estado,presenca_registrada_em FROM servicos.agendamentos_food_truck'));
    expect(v.rows).toEqual([{evento_id:'futuro',estado:'confirmada',presenca_registrada_em:null}]);
    await expect(conciliarReservas(bancos.app,ctx,[{eventoId:'futuro',fornecedorId:u.id,categoria:'salgado'}])).rejects.toThrow('já está vinculado');
  });
});
