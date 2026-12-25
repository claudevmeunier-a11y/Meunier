import { redirect } from 'next/navigation';
import { sessaoBase } from '@/src/site/sessao';
import { comOrganizacao } from '@/src/nucleo/db';
import { exigir } from '@/src/autorizacao/permissoes';
import { ErroAutorizacao } from '@/src/nucleo/erros';
import { obterPool } from '@/src/nucleo/pool';
import { parametrosFoodTruck } from '@/src/servicos/food_truck_parametros';
import { numerosDasRegras, perguntasFrequentes } from '@/src/servicos/food_truck_regras';
import { ConteudoRegras } from './conteudo';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Regras de uso · Golden Park Ecolazer Residence' };

export default async function Pagina() {
  const sessao = await sessaoBase();
  if (!sessao) redirect('/entrar?destino=/portal/food-truck/regras');
  const pool = obterPool();
  try { await comOrganizacao(pool, sessao.ctx.organizacaoId, (c) => exigir(c, sessao.ctx, 'food_truck.agendar')); }
  catch (e) { if (e instanceof ErroAutorizacao) return <p role="alert">Sua conta não tem acesso ao Food Truck.</p>; throw e; }

  // Os números vêm da Parametrização da organização: a regra divulgada é a regra aplicada.
  const p = await parametrosFoodTruck(pool, sessao.ctx.organizacaoId);
  return <ConteudoRegras n={numerosDasRegras(p)} faq={perguntasFrequentes(p)} />;
}
