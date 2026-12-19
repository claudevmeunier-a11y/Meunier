import Link from 'next/link';
import {exigirAdministracao} from '@/src/site/sessao';
import {obterPool} from '@/src/nucleo/pool';
import {comOrganizacao} from '@/src/nucleo/db';
import {permissoesEfetivas} from '@/src/autorizacao/permissoes';
import {previaConciliacao} from '@/src/servicos/conciliar_agenda_google';
import {BotaoConfirmar} from '@/src/site/botao-confirmar';
import {conciliarAcao} from './acoes';
import type {CategoriaFoodTruck} from '@/src/servicos/food_truck';

export const dynamic='force-dynamic';
export const metadata={title:'Conciliar reservas · Agenda Oficial'};
const CATEGORIAS:CategoriaFoodTruck[]=['salgado','doce','livre'];
const rotulo={salgado:'Salgado',doce:'Doce',livre:'Diversa'};
export default async function Pagina({searchParams}:{searchParams:Promise<{de?:string;ate?:string;erro?:string;ok?:string}>}){
 const {ctx}=await exigirAdministracao();const pool=obterPool();
 const p=await comOrganizacao(pool,ctx.organizacaoId,c=>permissoesEfetivas(c,ctx));
 if(!p.has('sistema.configurar'))return <p role="alert">Somente o Gestor do Sistema pode conciliar reservas.</p>;
 const b=await searchParams;const hoje=new Date().toLocaleDateString('en-CA',{timeZone:'America/Sao_Paulo'});
 const de=b.de??hoje,ate=b.ate??(Number(hoje.slice(0,4))+1)+'-12-31';
 let d:Awaited<ReturnType<typeof previaConciliacao>>|null=null;
 try{d=await previaConciliacao(pool,ctx,de,ate);}catch(e){console.error('Prévia da conciliação',e);}
 const ocupadas=new Map<string,number>();
 for(const a of d?.ocupadas??[]){const k=a.data+':'+a.categoria;ocupadas.set(k,(ocupadas.get(k)??0)+a.n);}
 return <>
  <p><Link href="/admin/agenda-oficial/importar">‹ Importar histórico</Link></p>
  <h1 className="painel-titulo">Conciliar reservas futuras</h1>
  <p className="painel-data">Associe os eventos arquivados às fichas existentes e confirme a vaga ocupada.</p>
  {b.ok&&<p className="perfis-aviso" role="status">{b.ok}</p>}{b.erro&&<p className="perfis-aviso perfis-aviso-erro" role="alert">{b.erro}</p>}
  <section className="painel-cartao"><div className="cores-agenda">
  <p>Confira os eventos e selecione apenas reservas válidas. Ao incorporar, o horário e o identificador do Google são preservados, a vaga passa a contar no calendário e o fornecedor pode consultar a reserva. Nenhuma presença histórica será registrada nem aviso enviado nesta operação.</p>
  <form method="get" className="lista-busca"><label>De <input name="de" type="date" defaultValue={de} required/></label><label>Até <input name="ate" type="date" defaultValue={ate} required/></label><button className="botao">Consultar</button></form>
  {!d&&<p role="alert">Não foi possível consultar o arquivo. Confira a migração e o período.</p>}
  {d&&<p><strong>{d.eventos.length}</strong> eventos de Food Truck futuros ainda sem visita correspondente. As vagas exibidas consideram reservas existentes e fila convocada; novas escolhas ainda precisam de validação.</p>}
  </div></section>
  {!!d?.eventos.length&&<form action={conciliarAcao} className="painel-cartao"><input type="hidden" name="de" value={de}/><input type="hidden" name="ate" value={ate}/>
  <div className="ft-tabela-rolagem"><table className="painel-tabela"><thead><tr><th>Incluir</th><th>Evento</th><th>Data e horário</th><th>Fornecedor</th><th>Vaga ocupada</th><th>Vagas atuais</th></tr></thead><tbody>
    {d.eventos.map(e=><tr key={e.evento_id}><td><input type="checkbox" name="evento" value={e.evento_id} aria-label={'Incluir '+e.titulo}/></td>
    <td>{e.titulo}{e.origem==='meunier'&&<small> · Conferir publicação anterior</small>}</td>
    <td>{e.data.split('-').reverse().join('/')} {e.hora_inicio??'Dia todo'}</td>
    <td><select name={'fornecedor:'+e.evento_id} aria-label={'Fornecedor de '+e.titulo} defaultValue={e.fornecedor_id??''}><option value="">Selecione</option>{d.fornecedores.map(f=><option key={f.id} value={f.id}>{f.nome} · {rotulo[f.categoria]}</option>)}</select></td>
    <td><select name={'categoria:'+e.evento_id} aria-label={'Vaga de '+e.titulo} defaultValue={e.categoria??''}><option value="">Selecione</option>{CATEGORIAS.map(c=><option key={c} value={c}>{rotulo[c]}</option>)}</select></td>
    <td>{CATEGORIAS.map(c=>rotulo[c]+': '+Math.max(0,d.vagas[c]-(ocupadas.get(e.data+':'+c)??0))).join(' · ')}</td></tr>)}
  </tbody></table></div><div className="cores-agenda-rodape"><BotaoConfirmar className="botao" mensagem="Incorporar as reservas selecionadas? A operação é integral e não altera o Google Agenda.">Incorporar selecionadas</BotaoConfirmar></div></form>}
 </>;
}
