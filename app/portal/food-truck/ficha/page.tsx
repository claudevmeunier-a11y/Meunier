import { notFound } from 'next/navigation';
import { sessaoBase } from '@/src/site/sessao';
import { comOrganizacao } from '@/src/nucleo/db';
import { exigir } from '@/src/autorizacao/permissoes';
import { ErroAutorizacao } from '@/src/nucleo/erros';
import { obterPool } from '@/src/nucleo/pool';
import { lerFicha } from '@/src/servicos/food_truck_ficha';
import { infoRegulamento } from '@/src/servicos/regulamentos';
import { FormularioFicha, ICONE, MenuFoodTruck } from '../componentes';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Minha ficha · Golden Park Ecolazer Residence' };

export default async function Pagina({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string }> }) {
  const { ok, erro } = await searchParams;
  const sessao = await sessaoBase();
  if (!sessao) notFound();
  const pool = obterPool();
  try {
    await comOrganizacao(pool, sessao.ctx.organizacaoId, (c) => exigir(c, sessao.ctx, 'food_truck.agendar'));
  } catch (e) {
    if (e instanceof ErroAutorizacao) return <p role="alert">Sua conta não tem acesso ao Food Truck.</p>;
    throw e;
  }
  const ficha = await lerFicha(pool, sessao.ctx.organizacaoId, sessao.ctx.usuarioId);

  return (
    <div className="perfis-tela portal-tela ft-campos">
      <div className="perfis-titulo">
        <h1>Minha ficha</h1>
        <span className="perfis-titulo-linha" aria-hidden="true" />
        <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="5" y="3" width="14" height="18" rx="2" /><path d="M9 8h6M9 12h6M9 16h4" /></svg>
      </div>
      <MenuFoodTruck ativo="ficha" />
      {ok && <p role="status" className="perfis-aviso">{ok}</p>}
      {erro && <p role="alert" className="perfis-aviso perfis-aviso-erro">{erro}</p>}
      <section className="perfis-bloco portal-bloco" aria-labelledby="dados-ficha">
        <header className="perfis-faixa">
          <svg {...ICONE}><rect x="5" y="3" width="14" height="18" rx="2" /><path d="M9 8h6M9 12h6M9 16h4" /></svg>
          <h2 id="dados-ficha">{ficha ? 'Dados do Food Truck' : 'Cadastro do Food Truck'}</h2>
        </header>
        <div className="perfis-corpo">
          <FormularioFicha ficha={ficha ?? undefined} temRegulamento={Boolean(await infoRegulamento(pool, sessao.ctx.organizacaoId, 'food_truck'))} />
        </div>
      </section>
    </div>
  );
}
