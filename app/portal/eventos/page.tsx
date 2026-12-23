import { redirect } from 'next/navigation';
import Link from 'next/link';
import { sessaoBase } from '@/src/site/sessao';
import { comOrganizacao } from '@/src/nucleo/db';
import { permissoesEfetivas } from '@/src/autorizacao/permissoes';
import { obterPool } from '@/src/nucleo/pool';
import { listarAgenda } from '@/src/painel/agenda';
import { CALENDARIOS, type Calendario } from '@/src/servicos/eventos_associacao';
import { dataValida, hojeSaoPaulo, dataPorExtenso, dataCurta, gradeDoMes, mesPorExtenso, somarMeses, somarDias, semanaDe } from '@/src/painel/datas';
import { ImagemAgenda } from '../../admin/agenda/imagem-agenda';
import { listarAvaliacoes } from '@/src/servicos/avaliacoes-agenda';
import { minhasUnidades } from '@/src/cadastro/servico';
import { avaliarAcao } from './avaliar';
import { perfilInicial } from '@/src/site/perfil-inicial';
import { podeConsultarAgendaOficial, podeAvaliarAgendaOficial } from '@/src/painel/agenda-acesso';
import '../../admin/agenda/agenda-oficial.css';
export const dynamic = 'force-dynamic';
export const metadata = { title:'Agenda Oficial · Golden Park Ecolazer Residence' };
export default async function Pagina({searchParams}:{searchParams:Promise<{data?:string;modo?:string;agenda?:string;ok?:string;erro?:string}>}) {
  const s=await sessaoBase();
  if(!s) redirect('/entrar');
  const pool=obterPool();
  const p=await comOrganizacao(pool,s.ctx.organizacaoId,c=>permissoesEfetivas(c,s.ctx));
  if(perfilInicial(p)==='administracao') redirect('/admin/agenda');
  if(!podeConsultarAgendaOficial(p)) return <p role="alert">Sua conta não tem acesso à Agenda Oficial.</p>;
  const morador=podeAvaliarAgendaOficial(p);
  const q=await searchParams, hoje=hojeSaoPaulo(), data=dataValida(q.data)||hoje;
  const modo=['dia','semana','mes','lista'].includes(q.modo||'') ? q.modo! : 'mes';
  const agenda=q.agenda && Object.hasOwn(CALENDARIOS,q.agenda)?q.agenda:'';
  const grade=gradeDoMes(data), semana=semanaDe(data);
  const dias=modo==='dia'?[data]:modo==='semana'?semana:grade;
  const {itens}=await listarAgenda(pool,s.ctx,dias[0]!,dias[dias.length-1]!,agenda,true);
  const url=(d:string,m=modo,a=agenda)=>'/portal/eventos?'+new URLSearchParams({data:d,modo:m,agenda:a});
  const anterior=modo==='dia'?somarDias(data,-1):modo==='semana'?somarDias(data,-7):somarMeses(data,-1);
  const posterior=modo==='dia'?somarDias(data,1):modo==='semana'?somarDias(data,7):somarMeses(data,1);
  const lista=modo==='mes'||modo==='dia'?itens.filter(e=>e.data===data):modo==='lista'?itens.filter(e=>e.data.slice(0,7)===data.slice(0,7)):itens;
  const avaliacoes=morador?await listarAvaliacoes(pool,s.ctx,'morador',lista.map(e=>e.id)):[];
  const unidades=morador?(await minhasUnidades(pool,s.ctx)).filter(u=>u.tipo==='morador'):[];
  const agora=new Intl.DateTimeFormat('en-GB',{timeZone:'America/Sao_Paulo',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date());
  const teveFim=(e:typeof lista[number])=>e.data<hoje||(e.data===hoje&&Boolean(e.horaFim)&&e.horaFim!.slice(0,5)<=agora);
  return <div className="perfis-tela portal-tela ft-compacto">
    <div className="perfis-titulo"><h1>Agenda Oficial</h1><span className="perfis-titulo-linha" aria-hidden="true"/></div>
    {q.ok&&<p role="status">{q.ok}</p>}{q.erro&&<p role="alert">{q.erro}</p>}
    <form method="get" className="ft-linha" style={{display:'flex',gap:8,flexWrap:'wrap',marginBottom:12}}>
      <Link className="botao" href={url(hoje)}>Hoje</Link>
      {(['dia','semana','mes','lista'] as const).map((m,i)=><Link key={m} className="botao" aria-current={m===modo?'page':undefined} href={url(data,m)}>{['Dia','Semana','Mês','Lista'][i]}</Link>)}
      <input type="hidden" name="modo" value={modo}/><label>Data <input type="date" name="data" defaultValue={data}/></label>
      <label>Agenda <select name="agenda" defaultValue={agenda}><option value="">Todas</option>{Object.entries(CALENDARIOS).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label><button className="botao" type="submit">Ir</button>
    </form>
    <div className="agenda-oficial-mes" style={modo!=='mes'?{gridTemplateColumns:'minmax(0,1fr)'}:undefined}>
      {modo==='mes'&&<section className="perfis-bloco agenda-oficial-calendario"><header className="perfis-faixa"><h2>Agenda</h2></header><div className="agenda-oficial-mes-corpo"><div className="agenda-oficial-mes-nav"><Link aria-label="Mês anterior" href={url(anterior)}>‹</Link><strong>{mesPorExtenso(data)}</strong><Link aria-label="Próximo mês" href={url(posterior)}>›</Link></div>
      <div className="agenda-oficial-grade">{['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'].map(x=><span className="agenda-oficial-dia-semana" key={x}>{x}</span>)}{grade.map(d=><Link key={d} href={url(d)} aria-label={dataPorExtenso(d)} aria-current={d===data?'date':undefined} className={'agenda-oficial-dia'+(d===data?' selecionado':'')+(d===hoje?' hoje':'')} style={d.slice(0,7)!==data.slice(0,7)?{opacity:.5}:undefined}><strong>{Number(d.slice(-2))}</strong><span className="agenda-oficial-bolinhas">{(Object.keys(CALENDARIOS) as Calendario[]).map(c=>{const n=itens.filter(e=>e.data===d&&e.calendario===c).length;return n>0?<span key={c} className="agenda-oficial-grupo" title={CALENDARIOS[c]+': '+n}><i className={'agenda-oficial-bolinha bolinha-'+c}/><small>{n}</small></span>:null})}</span></Link>)}</div>
      <div className="agenda-oficial-legenda">{Object.entries(CALENDARIOS).map(([c,n])=><span key={c}><i className={'agenda-oficial-bolinha bolinha-'+c}/>{n}</span>)}</div></div></section>}
      <section className="perfis-bloco agenda-oficial-eventos"><header className="perfis-faixa"><h2>{modo==='mes'||modo==='dia'?dataPorExtenso(data):modo==='semana'?'Semana de '+dataCurta(semana[0]!)+' a '+dataCurta(semana[6]!):mesPorExtenso(data)}</h2></header>
      <div className="agenda-oficial-eventos-corpo">{modo!=='mes'&&<div className="agenda-oficial-mes-nav"><Link href={url(anterior)} aria-label="Período anterior">‹</Link><Link href={url(posterior)} aria-label="Próximo período">›</Link></div>}
      {lista.length===0?<p>Nenhum evento programado no período.</p>:<ul className="perfis-lista">{lista.map(e=><li key={e.origem+e.id} style={{padding:'9px 0',borderBottom:'1px solid var(--ds-borda)'}}><div className="agenda-oficial-evento-link"><ImagemAgenda src={e.imagemUrl?.replace('/admin/agenda','/portal/eventos')} titulo={e.nomeExibicao||e.titulo} calendario={e.calendario}/><div><strong>{e.nomeExibicao||e.titulo}</strong><small>{(modo==='semana'||modo==='lista'?dataCurta(e.data)+' · ':'')}{e.horaInicio?.slice(0,5)||'Dia inteiro'}{e.horaFim?' às '+e.horaFim.slice(0,5):''} · {CALENDARIOS[e.calendario]}</small>{e.local&&<small>{e.local}</small>}{e.descricao&&<p style={{whiteSpace:'pre-line',margin:'4px 0'}}>{e.descricao}</p>}</div></div>
      {avaliacoes.filter(a=>a.evento_id===e.id||a.visita_id===e.id).map(a=><div key={a.id} style={{padding:'6px 0'}}><span style={{color:'#b09137'}}>{'★'.repeat(a.nota)+'☆'.repeat(5-a.nota)}</span> · {a.nome_exibicao} · {a.unidade_exibicao} · {new Date(a.criado_em).toLocaleDateString('pt-BR',{timeZone:'America/Sao_Paulo'})}{a.comentario&&<p>{a.comentario}</p>}</div>)}
      {teveFim(e)&&unidades.length>0&& !avaliacoes.some(a=>a.minha&&(a.evento_id===e.id||a.visita_id===e.id))&&<details style={{marginTop:6}}><summary>Avaliar</summary><form action={avaliarAcao} style={{display:'grid',gap:8,padding:'8px 0'}}><input type="hidden" name="id" value={e.id}/><input type="hidden" name="origem" value={e.origem}/><input type="hidden" name="data" value={e.data}/><fieldset><legend>Classificação</legend>{[1,2,3,4,5].map(n=><label key={n} style={{marginRight:8}}><input type="radio" name="nota" value={n} required/> {n} ★</label>)}</fieldset><label>Comentário (opcional)<textarea name="comentario" maxLength={1000} rows={2}/></label><label>Unidade <select name="unidade" required>{unidades.map(u=><option key={u.unidade.id} value={u.unidade.id}>{u.unidade.identificador}</option>)}</select></label><label><input name="ciente" type="checkbox" required/> Estou ciente de que meu primeiro e último nome, quadra e lote serão exibidos com a avaliação.</label><button type="submit" className="botao">Enviar avaliação</button></form></details>}
      </li>)}</ul>}</div></section>
    </div></div>;
}
