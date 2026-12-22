
import { afterAll, describe, expect, it } from 'vitest';
import { bancos, fecharBancos, novaOrganizacao, novoUsuario, curto } from './apoio.js';
import { comOrganizacao } from '../src/nucleo/db.js';
import { criarLicenca, definirModulo } from '../src/plataforma/servico.js';
import { adicionarParticipante } from '../src/identidade/participacoes.js';
import { cadastrarFornecedorAdmin, fichaFornecedorAdmin } from '../src/servicos/food_truck_fornecedores.js';
import { salvarFicha, lerFicha, editarFichaAdmin, baixarDocumentoFicha } from '../src/servicos/food_truck_ficha.js';
import { salvarFotoPerfil, lerFotoPerfil } from '../src/identidade/foto_perfil.js';
import { fotoFornecedor, definirFotoFornecedorAdmin } from '../src/servicos/food_truck_central.js';
import { processarNotificacoesFoodTruck } from '../src/servicos/food_truck_notificacoes.js';

afterAll(fecharBancos);
describe('Homologação 02: ficha compartilhada, permissões e notificações', () => {
  it('integra os dois portais sem modificar visitas já cadastradas', async () => {
    const org=await novaOrganizacao();
    await criarLicenca(bancos.plataforma,{organizacaoId:org.id,tipo:'especial',modulos:['portal_morador'],validaDe:'2020-01-01'});
    await definirModulo(bancos.plataforma,org.id,'portal_morador',true);
    const admin={organizacaoId:org.id,usuarioId:org.admin.id};
    const gestor=await novoUsuario('gestor-etapa02');
    await adicionarParticipante(bancos.app,admin,{email:gestor.email,papeis:['administrador']});
    const gestao={organizacaoId:org.id,usuarioId:gestor.id};
    const email='ft-'+curto()+'@example.com';
    const id=await cadastrarFornecedorAdmin(bancos.app,gestao,{nome:'Truck Homologação',categoria:'doce',email,whatsapp:'17999990000'});
    const fornecedor={organizacaoId:org.id,usuarioId:id};
    await comOrganizacao(bancos.app,org.id,async c=>{
      await c.query(`INSERT INTO servicos.parametros_food_truck(organizacao_id,vagas_salgado,vagas_doce,vagas_livre,visitas_semana,visitas_mes,hora_inicio,hora_fim,hora_limite,meses_falta_1,meses_falta_2,meses_falta_3,cancela_a_partir,email_notificacoes_admin)
      VALUES($1,2,1,1,1,4,18,22,17,1,3,6,2,'admin@example.com')
      ON CONFLICT(organizacao_id) DO UPDATE SET email_notificacoes_admin=EXCLUDED.email_notificacoes_admin`,[org.id]);
      await c.query(`INSERT INTO servicos.agendamentos_food_truck(organizacao_id,data,categoria,nome,agendado_por,estado)
      VALUES($1,'2030-05-01','doce','Truck Homologação',$2,'confirmada')`,[org.id,id]);
    });
    const visitas=async()=>comOrganizacao(bancos.app,org.id,async c=>(await c.query('SELECT * FROM servicos.agendamentos_food_truck WHERE organizacao_id=$1 AND agendado_por=$2 ORDER BY id',[org.id,id])).rows);
    const antes=await visitas();
    const pdf=Buffer.from('%PDF-1.4\n%%EOF');
    const png=Buffer.concat([Buffer.from([0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a]),Buffer.from('sintetica')]);
    const base={nome:'Truck Homologação',tipoComida:'salgado',descricao:'Bolos',whatsapp:'17999990001',responsavelNome:'Responsável sintético',cpf:'52998224725',endereco:'Rua Sintética, 10',placa:'ABC1D23',tipoVeiculo:'van',marcaVeiculo:'Fiat',modeloVeiculo:'Ducato',corVeiculo:'Branco',aceiteRegulamento:true,tiposAlimento:['doces','pudim'],horario:{inicio:'18:30',fim:'21:30'},somenteDocumentoPdf:true};
    await salvarFicha(bancos.app,org.id,id,base,{nome:'homologacao.pdf',dados:pdf});
    await salvarFotoPerfil(bancos.app,fornecedor,png);
    const f=await fichaFornecedorAdmin(bancos.app,gestao,id,'2030-01-01');
    expect(f).toMatchObject({nome:base.nome,categoria:'doce',tiposAlimento:['doces','pudim'],whatsapp:base.whatsapp,horario:base.horario,documentoNome:'homologacao.pdf',temDocumento:true,email});
    expect((await fotoFornecedor(bancos.app,gestao,id))?.dados.equals(png)).toBe(true);
    await expect(baixarDocumentoFicha(bancos.app,fornecedor,id)).rejects.toThrow();
    await expect(baixarDocumentoFicha(bancos.app,gestao,id)).rejects.toThrow();
    const d={nome:'Truck Homologação Editado',tipoComida:'livre',descricao:'Bolos',whatsapp:'17999990002',cardapioUrl:'',responsavelNome:base.responsavelNome,placa:base.placa,tipoVeiculo:base.tipoVeiculo,marcaVeiculo:base.marcaVeiculo,modeloVeiculo:base.modeloVeiculo,corVeiculo:base.corVeiculo,horaInicio:'19:00',horaFim:'22:00'};
    await expect(editarFichaAdmin(bancos.app,fornecedor,id,d)).rejects.toThrow();
    await editarFichaAdmin(bancos.app,gestao,id,d);
    const portal=await lerFicha(bancos.app,org.id,id);
    expect(portal).toMatchObject({nome:d.nome,tipoComida:'livre',whatsapp:d.whatsapp,horario:{inicio:'19:00',fim:'22:00'},tiposAlimento:base.tiposAlimento,documentoNome:'homologacao.pdf'});
    const png2=Buffer.concat([png,Buffer.from('nova')]);
    await definirFotoFornecedorAdmin(bancos.app,gestao,id,png2);
    expect((await lerFotoPerfil(bancos.app,id))?.dados.equals(png2)).toBe(true);
    const mensagens:{para:string;texto:string}[]=[];
    const result=await processarNotificacoesFoodTruck(bancos.app,org.id,async m=>{mensagens.push(m)},id,10);
    expect(result).toEqual({enviados:4,pendentes:0});
    expect(mensagens.filter(m=>m.para==='admin@example.com')).toHaveLength(2);
    expect(mensagens.filter(m=>m.para===email)).toHaveLength(2);
    expect(mensagens.some(m=>m.texto.includes('Ficha cadastral atualizada'))).toBe(true);
    expect(mensagens.some(m=>m.texto.includes('Foto ou logomarca atualizada'))).toBe(true);
    const auditoria=await bancos.dono.query('SELECT acao FROM auditoria.eventos WHERE alvo_id=$1',[id]);
    expect(auditoria.rows.map(r=>r.acao)).toEqual(expect.arrayContaining(['ficha_food_truck_salva','ficha_food_truck_editada_pela_administracao','foto_perfil_enviada','foto_fornecedor_enviada_pela_administracao']));
    expect(await visitas()).toEqual(antes);
  });
});
