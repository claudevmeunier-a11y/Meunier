import { redirect } from 'next/navigation';
import { sessaoBase } from '@/src/site/sessao';
import { comOrganizacao } from '@/src/nucleo/db';
import { exigir } from '@/src/autorizacao/permissoes';
import { ErroAutorizacao } from '@/src/nucleo/erros';
import { obterPool } from '@/src/nucleo/pool';
export const dynamic = 'force-dynamic';
import { infoRegulamento } from '@/src/servicos/regulamentos';
export const metadata = { title: 'Regras de uso · Golden Park Ecolazer Residence' };
export default async function Pagina() {
  const sessao = await sessaoBase();
  if (!sessao) redirect('/entrar?destino=/portal/food-truck/regulamento');
  const pool = obterPool();
  try { await comOrganizacao(pool, sessao.ctx.organizacaoId, (c) => exigir(c, sessao.ctx, 'food_truck.agendar')); }
  catch (e) { if (e instanceof ErroAutorizacao) return <p role="alert">Sua conta não tem acesso ao Food Truck.</p>; throw e; }
  const doc = await infoRegulamento(pool, sessao.ctx.organizacaoId, 'food_truck');
  return <div className="perfis-tela portal-tela"><div className="perfis-titulo"><h1>Regras de uso</h1><span className="perfis-titulo-linha" aria-hidden="true" /></div><section className="perfis-bloco portal-bloco"><div className="perfis-corpo">{doc ? <><p>{doc.arquivoNome}</p><a className="botao" href="/portal/regulamento/food_truck?modo=visualizar" target="_blank" rel="noopener">Consultar as Regras de uso vigentes (PDF)</a></> : <p>As Regras de uso ainda não foram publicadas. Consulte a Administração.</p>}</div></section></div>;
}
