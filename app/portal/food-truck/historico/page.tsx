import { notFound } from 'next/navigation';
import { sessaoBase } from '@/src/site/sessao';
import { comOrganizacao } from '@/src/nucleo/db';
import { exigir } from '@/src/autorizacao/permissoes';
import { ErroAutorizacao } from '@/src/nucleo/erros';
import { obterPool } from '@/src/nucleo/pool';
import { historicoVisitas } from '@/src/servicos/food_truck';
import { ICONE, MenuFoodTruck, ROTULO } from '../componentes';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Histórico de visitas · Golden Park Ecolazer Residence' };

const SITUACAO: Record<string, string> = {
  agendada: 'Agendada',
  confirmada: 'Confirmada',
  cancelada: 'Cancelada',
  liberada: 'Liberada',
};

export default async function Pagina() {
  const sessao = await sessaoBase();
  if (!sessao) notFound();
  const pool = obterPool();
  try {
    await comOrganizacao(pool, sessao.ctx.organizacaoId, (c) => exigir(c, sessao.ctx, 'food_truck.agendar'));
  } catch (e) {
    if (e instanceof ErroAutorizacao) return <p role="alert">Sua conta não tem acesso ao Food Truck.</p>;
    throw e;
  }
  const hoje = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
  const visitas = await historicoVisitas(pool, sessao.ctx.organizacaoId, sessao.ctx.usuarioId);

  return (
    <div className="perfis-tela portal-tela ft-campos">
      <div className="perfis-titulo">
        <h1>Histórico de visitas</h1>
        <span className="perfis-titulo-linha" aria-hidden="true" />
        <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10" /><path d="M12 8v4l3 2" /></svg>
      </div>
      <MenuFoodTruck ativo="historico" />

      <section className="perfis-bloco portal-bloco" aria-labelledby="historico">
        <header className="perfis-faixa">
          <svg {...ICONE}><circle cx="12" cy="12" r="10" /><path d="M12 8v4l3 2" /></svg>
          <h2 id="historico">Todas as suas visitas</h2>
        </header>
        <div className="perfis-corpo">
          {visitas.length === 0 && <p className="perfis-vazio">Você ainda não tem visitas registradas.</p>}
          <ul className="perfis-lista">
            {visitas.map((v) => {
              const passada = v.data < hoje;
              const situacao = SITUACAO[v.estado] ?? v.estado;
              return (
                <li className="ft-linha" key={v.id}>
                  <span className="ft-linha-texto">
                    <strong>{new Date(`${v.data}T00:00:00Z`).toLocaleDateString('pt-BR', { timeZone: 'UTC' })}</strong> · {ROTULO[v.categoria as keyof typeof ROTULO] ?? v.categoria} · 18h às 22h
                  </span>
                  <span className="perfis-papel">
                    {passada && v.estado !== 'cancelada' ? 'Realizada' : situacao}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      </section>
    </div>
  );
}
