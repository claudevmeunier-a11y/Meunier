import { redirect } from 'next/navigation';
import { sessaoBase } from '@/src/site/sessao';
import { comOrganizacao } from '@/src/nucleo/db';
import { exigir } from '@/src/autorizacao/permissoes';
import { ErroAutorizacao } from '@/src/nucleo/erros';
import { obterPool } from '@/src/nucleo/pool';
import { parametrosFoodTruck } from '@/src/servicos/food_truck_parametros';
import { numerosDasRegras, perguntasFrequentes } from '@/src/servicos/food_truck_regras';
import { ConteudoRegras } from '@/app/portal/food-truck/regras/conteudo';
import { NavegacaoFoodTruck } from '@/src/site/admin/navegacao_food_truck';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Regras de uso · Golden Park Ecolazer Residence' };

/**
 * A mesma tela de Regras de uso que o fornecedor vê, agora no Administrativo.
 * É a mesma página, não uma cópia: a Administração precisa conferir exatamente o que foi publicado
 * para o fornecedor, e duas versões do mesmo texto acabariam divergindo na primeira correção.
 * Os números continuam vindo da Parametrização, então mudar um parâmetro muda as duas telas.
 */
export default async function Pagina() {
  const sessao = await sessaoBase();
  if (!sessao) redirect('/entrar?destino=/admin/food-truck/regras');
  const pool = obterPool();
  try { await comOrganizacao(pool, sessao.ctx.organizacaoId, (c) => exigir(c, sessao.ctx, 'food_truck.gerenciar')); }
  catch (e) { if (e instanceof ErroAutorizacao) return <p role="alert">Sua conta não tem acesso ao Controle de Food Trucks.</p>; throw e; }
  const p = await parametrosFoodTruck(pool, sessao.ctx.organizacaoId);
  return (
    <>
      <NavegacaoFoodTruck atual="regras" />
      <ConteudoRegras n={numerosDasRegras(p)} faq={perguntasFrequentes(p)} />
    </>
  );
}
