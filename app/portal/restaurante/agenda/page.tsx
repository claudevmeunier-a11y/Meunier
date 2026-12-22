import { redirect } from 'next/navigation';
import { sessaoBase } from '@/src/site/sessao';
import { obterPool } from '@/src/nucleo/pool';
import { comOrganizacao } from '@/src/nucleo/db';
import { exigir } from '@/src/autorizacao/permissoes';
import { ErroAutorizacao } from '@/src/nucleo/erros';
import { dataCurta, hojeSaoPaulo } from '@/src/painel/datas';
export const dynamic='force-dynamic';
export default async function Pagina(){
 const s=await sessaoBase();if(!s)redirect('/entrar/restaurante');
 const eventos=await comOrganizacao(obterPool(),s.ctx.organizacaoId,async c=>{
 await exigir(c,s.ctx,'restaurante.gerenciar');
 return (await c.query("SELECT id,titulo,to_char(data,'YYYY-MM-DD') data,to_char(hora_inicio,'HH24:MI') hi,to_char(hora_fim,'HH24:MI') hf FROM servicos.eventos_restaurante WHERE organizacao_id=$1 AND usuario_id=$2 AND estado='publicado' AND data >= $3 ORDER BY data,hora_inicio",[s.ctx.organizacaoId,s.ctx.usuarioId,hojeSaoPaulo()])).rows;
 }).catch(e=>{if(e instanceof ErroAutorizacao)return null;throw e});
 if(!eventos)return <p role="alert">Sem acesso ao restaurante.</p>;
 return <div className="perfis-tela portal-tela"><div className="perfis-titulo"><h1>Agenda</h1><span className="perfis-titulo-linha"/></div><section className="perfis-bloco"><header className="perfis-faixa"><h2>Próximos eventos publicados</h2></header><div className="perfis-corpo">{eventos.length===0?<p>Nenhum evento publicado.</p>:<ul className="perfis-lista">{eventos.map(e=><li className="ft-linha" key={e.id}><span>{dataCurta(e.data)} · {e.hi} às {e.hf}</span><strong>{e.titulo}</strong></li>)}</ul>}</div></section></div>
}
