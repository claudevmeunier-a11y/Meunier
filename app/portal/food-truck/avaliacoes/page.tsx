import { redirect } from 'next/navigation';
import { sessaoBase } from '@/src/site/sessao';
import { comOrganizacao } from '@/src/nucleo/db';
import { exigir } from '@/src/autorizacao/permissoes';
import { ErroAutorizacao } from '@/src/nucleo/erros';
import { obterPool } from '@/src/nucleo/pool';
export const dynamic = 'force-dynamic';
export const metadata = { title: 'Avaliações · Golden Park Ecolazer Residence' };
export default async function Pagina() {
  const sessao = await sessaoBase();
  if (!sessao) redirect('/entrar?destino=/portal/food-truck/avaliacoes');
  const pool = obterPool();
  try { await comOrganizacao(pool, sessao.ctx.organizacaoId, (c) => exigir(c, sessao.ctx, 'food_truck.agendar')); }
  catch (e) { if (e instanceof ErroAutorizacao) return <p role="alert">Sua conta não tem acesso ao Food Truck.</p>; throw e; }
  return <div className="perfis-tela portal-tela"><div className="perfis-titulo"><h1>Avaliações</h1><span className="perfis-titulo-linha" aria-hidden="true" /></div><section className="perfis-bloco portal-bloco"><div className="perfis-corpo"><p>O sistema de avaliações dos moradores ainda não está disponível.</p><p>As notas e os comentários serão exibidos aqui quando a funcionalidade estiver habilitada.</p></div></section></div>;
}
