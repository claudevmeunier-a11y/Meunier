import { redirect } from 'next/navigation';
import { sessaoBase } from '@/src/site/sessao';
import { obterPool } from '@/src/nucleo/pool';
import { listarAvaliacoes } from '@/src/servicos/avaliacoes-agenda';
import { ErroAutorizacao } from '@/src/nucleo/erros';
export async function AvaliacoesPainel({perfil}:{perfil:'restaurante'|'food_truck'}){
 const s=await sessaoBase();if(!s)redirect('/entrar');
 const lista=await listarAvaliacoes(obterPool(),s.ctx,perfil).catch(e=>{if(e instanceof ErroAutorizacao)return null;throw e});
 if(!lista)return <p role="alert">Sem acesso às avaliações.</p>;
 const media=lista.length?lista.reduce((n,a)=>n+Number(a.nota),0)/lista.length:null;
 return <div className="perfis-tela portal-tela"><div className="perfis-titulo"><h1>Avaliações</h1><span className="perfis-titulo-linha"/></div><section className="perfis-bloco"><header className="perfis-faixa"><h2>Classificação dos moradores</h2></header><div className="perfis-corpo">{media===null?<p>Nenhuma avaliação registrada.</p>:<p><strong style={{fontSize:24,color:'#b09137'}}>{'★'.repeat(Math.round(media))+'☆'.repeat(5-Math.round(media))}</strong> {media.toFixed(1)} / 5 · {lista.length} avaliações</p>}<ul className="perfis-lista">{lista.map(a=><li key={a.id} style={{padding:'8px 0',borderBottom:'1px solid var(--ds-borda)'}}><strong>{a.titulo}</strong><p><span style={{color:'#b09137'}}>{'★'.repeat(a.nota)+'☆'.repeat(5-a.nota)}</span> · {a.nome_exibicao} · {a.unidade_exibicao} · {new Date(a.criado_em).toLocaleDateString('pt-BR',{timeZone:'America/Sao_Paulo'})}</p>{a.comentario&&<p>{a.comentario}</p>}</li>)}</ul></div></section></div>;
}
