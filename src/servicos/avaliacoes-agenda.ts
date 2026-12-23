import type pg from 'pg';
import { comOrganizacao } from '../nucleo/db';
import { exigir, permissoesEfetivas, type Contexto } from '../autorizacao/permissoes';
import { ErroAutorizacao, ErroValidacao } from '../nucleo/erros';
import { nomeDeBoasVindas } from '../identidade/nomes';
import { lerParametros } from './food_truck_parametros';
import { registrar } from '../auditoria/registro';
import { EVENTO_PUBLICO_SQL } from '../painel/agenda-acesso';

const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export type OrigemAvaliacao='evento'|'food_truck';
export function validarAvaliacao(origem:string,id:string,nota:number,comentario:string) {
 if(!['evento','food_truck'].includes(origem)||!UUID.test(id)||!Number.isInteger(nota)||nota<1||nota>5||comentario.length>1000)throw new ErroValidacao('Informe uma avaliação válida (1 a 5 estrelas e até 1000 caracteres).');
}
export async function avaliarAgenda(pool:pg.Pool,ctx:Contexto,origem:string,id:string,nota:number,comentario:string,unidadeId:string){
 validarAvaliacao(origem,id,nota,comentario);
 if(!UUID.test(unidadeId))throw new ErroValidacao('Selecione sua unidade.');
 return comOrganizacao(pool,ctx.organizacaoId,async c=>{
 await exigir(c,ctx,'agenda.ver');await exigir(c,ctx,'portal.acessar');
 const morador=(await c.query("SELECT u.nome,un.identificador,un.agrupamento,un.numero FROM cadastro.vinculos v JOIN cadastro.unidades un ON un.organizacao_id=v.organizacao_id AND un.id=v.unidade_id JOIN identidade.usuarios u ON u.id=v.usuario_id WHERE v.organizacao_id=$1 AND v.usuario_id=$2 AND v.tipo='morador' AND v.fim IS NULL AND un.desativada_em IS NULL AND un.id=$3",[ctx.organizacaoId,ctx.usuarioId,unidadeId])).rows[0];
 if(!morador||!nomeDeBoasVindas(morador.nome))throw new ErroAutorizacao('Somente moradores identificados podem avaliar.');
 const par=origem==='food_truck'?await lerParametros(c,ctx.organizacaoId):null;
 const alvo=origem==='food_truck'?
 await c.query("SELECT id FROM servicos.agendamentos_food_truck WHERE organizacao_id=$1 AND id=$2 AND estado='confirmada' AND ((data + COALESCE(hora_fim, $3::time)) AT TIME ZONE 'America/Sao_Paulo') <= now() FOR SHARE",[ctx.organizacaoId,id,par!.horaFim]):
 await c.query("SELECT e.id FROM servicos.eventos_associacao e LEFT JOIN servicos.eventos_restaurante r ON r.organizacao_id=e.organizacao_id AND r.evento_associacao_id=e.id WHERE e.organizacao_id=$1 AND e.id=$2 AND e.cancelado_em IS NULL AND ((e.data + COALESCE(r.hora_fim,e.hora_fim,'24:00'::time)) AT TIME ZONE 'America/Sao_Paulo') <= now() AND "+EVENTO_PUBLICO_SQL+" FOR SHARE OF e",[ctx.organizacaoId,id]);
 if(!alvo.rowCount)throw new ErroValidacao('A avaliação estará disponível após o término do evento confirmado.');
 const unidade=morador.agrupamento&&morador.numero?'Quadra '+morador.agrupamento+' · Lote '+morador.numero:morador.identificador;
 const r=await c.query("INSERT INTO servicos.avaliacoes_agenda(organizacao_id,usuario_id,evento_id,visita_id,nota,comentario,nome_exibicao,unidade_exibicao) VALUES($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT DO NOTHING RETURNING id",[ctx.organizacaoId,ctx.usuarioId,origem==='evento'?id:null,origem==='food_truck'?id:null,nota,comentario.trim()||null,nomeDeBoasVindas(morador.nome),unidade]);
 if(!r.rowCount)throw new ErroValidacao('Você já avaliou este evento.');
 await registrar(c,{organizacaoId:ctx.organizacaoId,usuarioId:ctx.usuarioId,acao:'agenda_avaliada',alvoTipo:'evento',alvoId:id});
 });
}
export async function listarAvaliacoes(pool:pg.Pool,ctx:Contexto,perfil:'food_truck'|'restaurante'|'administracao'|'morador',ids?:string[]){
 return comOrganizacao(pool,ctx.organizacaoId,async c=>{
 if(perfil==='food_truck')await exigir(c,ctx,'food_truck.agendar');
 else if(perfil==='restaurante')await exigir(c,ctx,'restaurante.gerenciar');
 else if(perfil==='morador'){await exigir(c,ctx,'portal.acessar');await exigir(c,ctx,'agenda.ver');}
 else {await exigir(c,ctx,'agenda.ver');const p=await permissoesEfetivas(c,ctx);if(!p.has('cadastro.gerenciar')&&!p.has('sistema.configurar'))throw new ErroAutorizacao('Sem acesso às avaliações administrativas.');}
 // Uma aplicação de homologação anterior à migração mostra estado vazio, não dados fictícios.
 if(!(await c.query("SELECT to_regclass('servicos.avaliacoes_agenda') IS NOT NULL AS ok")).rows[0]?.ok)return [];
 const filtro=perfil==='food_truck'?'a.oculta_em IS NULL AND v.agendado_por=$2':perfil==='restaurante'?"a.oculta_em IS NULL AND e.agenda='restaurante' AND (r.usuario_id=$2 OR (r.id IS NULL AND e.criado_por=$2))":perfil==='morador'?"a.oculta_em IS NULL AND ((a.evento_id=ANY($3::uuid[]) AND e.cancelado_em IS NULL AND "+EVENTO_PUBLICO_SQL+") OR (a.visita_id=ANY($3::uuid[]) AND v.estado='confirmada'))":'$2::uuid IS NOT NULL';
 const args=perfil==='morador'?[ctx.organizacaoId,ctx.usuarioId,ids??[]]:[ctx.organizacaoId,ctx.usuarioId];
 const sql=`SELECT a.id,a.nota,a.comentario,a.nome_exibicao,a.unidade_exibicao,a.criado_em,a.oculta_em,a.evento_id,a.visita_id, a.usuario_id=$2 AS minha, COALESCE(e.titulo,f.nome,v.nome) AS titulo FROM servicos.avaliacoes_agenda a LEFT JOIN servicos.eventos_associacao e ON e.organizacao_id=a.organizacao_id AND e.id=a.evento_id LEFT JOIN servicos.eventos_restaurante r ON r.organizacao_id=e.organizacao_id AND r.evento_associacao_id=e.id LEFT JOIN servicos.agendamentos_food_truck v ON v.organizacao_id=a.organizacao_id AND v.id=a.visita_id LEFT JOIN servicos.fichas_food_truck f ON f.organizacao_id=v.organizacao_id AND f.usuario_id=v.agendado_por WHERE a.organizacao_id=$1 AND (${filtro}) ORDER BY a.criado_em DESC`;
 return (await c.query(sql,args)).rows;
 });
}
export async function moderarAvaliacao(pool:pg.Pool,ctx:Contexto,id:string,ocultar:boolean){
 if(!UUID.test(id))throw new ErroValidacao('Avaliação inválida.');
 await comOrganizacao(pool,ctx.organizacaoId,async c=>{
 await exigir(c,ctx,'agenda.ver');const p=await permissoesEfetivas(c,ctx);
 if(!p.has('cadastro.gerenciar')&&!p.has('sistema.configurar'))throw new ErroAutorizacao('Sem permissão para moderar.');
 await c.query('UPDATE servicos.avaliacoes_agenda SET oculta_em=CASE WHEN $3 THEN now() ELSE NULL END,oculta_por=CASE WHEN $3 THEN $4::uuid ELSE NULL END WHERE organizacao_id=$1 AND id=$2',[ctx.organizacaoId,id,ocultar,ctx.usuarioId]);
 await registrar(c,{organizacaoId:ctx.organizacaoId,usuarioId:ctx.usuarioId,acao:ocultar?'avaliacao_ocultada':'avaliacao_restaurada',alvoTipo:'evento',alvoId:id});
 });
}
