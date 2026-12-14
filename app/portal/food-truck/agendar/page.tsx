import { notFound, redirect } from 'next/navigation';
import { sessaoBase } from '@/src/site/sessao';
import { comOrganizacao } from '@/src/nucleo/db';
import { exigir } from '@/src/autorizacao/permissoes';
import { ErroAutorizacao } from '@/src/nucleo/erros';
import { obterPool } from '@/src/nucleo/pool';
import { vagasDoDia, vagasDoMes } from '@/src/servicos/food_truck';
import { lerFicha } from '@/src/servicos/food_truck_ficha';
import { CalendarioVagas } from '../calendario-vagas';
import { agendarAcao } from '../acoes';
import { ICONE, MenuFoodTruck, proximosDias, ROTULO } from '../componentes';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Agendar visita · Golden Park Ecolazer Residence' };

export default async function Pagina({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string; mes?: string; data?: string }> }) {
  const { ok, erro, mes: mesParam, data: dataParam } = await searchParams;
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
  if (!ficha) redirect('/portal/food-truck');

  const dias = proximosDias(14);
  const hoje = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
  const [anoAtual, mesAtual] = hoje.split('-').map(Number);
  const mesPedido = /^\d{4}-\d{2}$/.test(mesParam ?? '') ? mesParam!.split('-').map(Number) : null;
  const ano = mesPedido && mesPedido[1] >= 1 && mesPedido[1] <= 12 ? mesPedido[0] : anoAtual;
  const mes = mesPedido && mesPedido[1] >= 1 && mesPedido[1] <= 12 ? mesPedido[1] : mesAtual;
  const vagasMes = await vagasDoMes(pool, sessao.ctx.organizacaoId, ano, mes);
  const vagas = await Promise.all(dias.map((d) => vagasDoDia(pool, sessao.ctx.organizacaoId, d)));
  const tipo = ficha.tipoComida;
  const dataInicial = dataParam && dias.includes(dataParam) ? dataParam : undefined;

  return (
    <div className="perfis-tela portal-tela ft-campos">
      <div className="perfis-titulo">
        <h1>Agendar visita</h1>
        <span className="perfis-titulo-linha" aria-hidden="true" />
        <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="17" rx="2" /><path d="M3 9h18M8 2v4M16 2v4" /></svg>
      </div>
      <MenuFoodTruck ativo="agendar" />
      {ok && <p role="status" className="perfis-aviso">{ok}</p>}
      {erro && <p role="alert" className="perfis-aviso perfis-aviso-erro">{erro}</p>}

      <section className="perfis-bloco portal-bloco" aria-labelledby="agenda-food">
        <header className="perfis-faixa">
          <svg {...ICONE}><rect x="3" y="4" width="18" height="17" rx="2" /><path d="M3 9h18M8 2v4M16 2v4" /></svg>
          <h2 id="agenda-food">Agenda de vagas</h2>
        </header>
        <div className="perfis-corpo">
          <CalendarioVagas ano={ano} mes={mes} vagas={vagasMes} hoje={hoje} caminho="/portal/food-truck/agendar" />
        </div>
      </section>

      <section className="perfis-bloco portal-bloco" aria-labelledby="data">
        <header className="perfis-faixa">
          <svg {...ICONE}><circle cx="12" cy="12" r="10" /><path d="M12 8v4l3 2" /></svg>
          <h2 id="data">Escolher a data</h2>
        </header>
        <div className="perfis-corpo">
          <p><small>Visitas das 18h às 22h, todos os dias.</small></p>
          <ul className="perfis-lista">
            {dias.map((d, i) => (
              <li className="perfis-linha" key={d}>
                <div className="perfis-dados">
                  <span className="perfis-nome">{new Date(`${d}T00:00:00Z`).toLocaleDateString('pt-BR', { timeZone: 'UTC' })}</span>
                  <span className="perfis-papel">Vagas para {ROTULO[tipo].toLowerCase()}: {vagas[i][tipo]}</span>
                </div>
              </li>
            ))}
          </ul>
          <form action={agendarAcao} className="perfis-form">
            <label className="perfis-campo">
              <span className="perfis-campo-rotulo">Data da visita</span>
              <input type="date" name="data" required min={dias[0]} defaultValue={dataInicial} />
            </label>
            <button className="perfis-cadastrar" type="submit">Agendar visita</button>
          </form>
        </div>
      </section>
    </div>
  );
}
