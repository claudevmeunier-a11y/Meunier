import { exigirAdministracao } from '@/src/site/sessao';
import { obterPool } from '@/src/nucleo/pool';
import { listarAvaliacoes } from '@/src/servicos/avaliacoes-agenda';
import { ErroAutorizacao } from '@/src/nucleo/erros';
import { moderarAcao } from './acoes';
export const dynamic='force-dynamic';
export default async function Pagina(){
 const {ctx}=await exigirAdministracao();
 const lista=await listarAvaliacoes(obterPool(),ctx,'administracao').catch(e=>{if(e instanceof ErroAutorizacao)return null;throw e});
 if(!lista)return <p role="alert">Sem autorização para moderar avaliações.</p>;
 return <div className="perfis-tela"><div className="perfis-titulo"><h1>Avaliações da agenda</h1></div><a href="/admin/agenda">Voltar à agenda</a><section className="perfis-bloco"><div className="perfis-corpo">{!lista.length&&<p>Nenhuma avaliação registrada.</p>}<ul className="perfis-lista">{lista.map(a=><li key={a.id}><strong>{a.titulo} · {a.nota}/5</strong><p>{a.nome_exibicao} · {a.unidade_exibicao}</p><p>{a.comentario}</p><p>{a.oculta_em?'Ocultada':'Visível'}</p><form action={moderarAcao}><input type="hidden" name="id" value={a.id}/><input type="hidden" name="ocultar" value={String(!a.oculta_em)}/><button className="botao">{a.oculta_em?'Restaurar':'Ocultar'}</button></form></li>)}</ul></div></section></div>
}
