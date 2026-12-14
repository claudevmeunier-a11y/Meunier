import { notFound } from 'next/navigation';
import { sessaoBase } from '@/src/site/sessao';
import { comOrganizacao } from '@/src/nucleo/db';
import { exigir } from '@/src/autorizacao/permissoes';
import { ErroAutorizacao } from '@/src/nucleo/erros';
import { obterPool } from '@/src/nucleo/pool';
import { agendaDoMes, vagasDoMes } from '@/src/servicos/food_truck';
import { lerFicha } from '@/src/servicos/food_truck_ficha';
import { CalendarioVagas } from '../calendario-vagas';
import { agendarAcao } from '../acoes';
import { ICONE, MenuFoodTruck, ROTULO } from '../componentes';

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
  if (!ficha) {
    return (
      <div className="perfis-tela portal-tela ft-campos">
        <div className="perfis-titulo">
          <h1>Agendar visita</h1>
          <span className="perfis-titulo-linha" aria-hidden="true" />
        </div>
        <MenuFoodTruck ativo="agendar" />
        <p role="alert" className="perfis-aviso perfis-aviso-erro">Finalize o cadastro do seu Food Truck para agendar visitas.</p>
        <p><a className="botao" href="/portal/food-truck/ficha">Preencher cadastro</a></p>
      </div>
    );
  }

  const hoje = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
  const [anoAtual, mesAtual] = hoje.split('-').map(Number);
  const mesPedido = /^\d{4}-\d{2}$/.test(mesParam ?? '') ? mesParam!.split('-').map(Number) : null;
  const ano = mesPedido && mesPedido[1] >= 1 && mesPedido[1] <= 12 ? mesPedido[0] : anoAtual;
  const mes = mesPedido && mesPedido[1] >= 1 && mesPedido[1] <= 12 ? mesPedido[1] : mesAtual;
  const vagasMes = await vagasDoMes(pool, sessao.ctx.organizacaoId, ano, mes);
  const agenda = await agendaDoMes(pool, sessao.ctx.organizacaoId, sessao.ctx.usuarioId, ano, mes);
  const tipo = ficha.tipoComida;
  const dataSelecionada = dataParam && /^\d{4}-\d{2}-\d{2}$/.test(dataParam) && dataParam >= hoje ? dataParam : null;
  const trucksDoDia = dataSelecionada ? agenda.filter((a) => a.data === dataSelecionada) : [];
  const vagasDoDiaSel = dataSelecionada ? vagasMes[dataSelecionada] : undefined;
  const titulo = dataSelecionada
    ? new Date(`${dataSelecionada}T00:00:00Z`).toLocaleDateString('pt-BR', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long' })
    : null;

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
          <CalendarioVagas ano={ano} mes={mes} vagas={vagasMes} hoje={hoje} caminho="/portal/food-truck/agendar" diaSelecionado={dataSelecionada} />
        </div>
      </section>

      {dataSelecionada && (
        <section className="perfis-bloco portal-bloco" aria-labelledby="dia-food">
          <header className="perfis-faixa">
            <svg {...ICONE}><circle cx="12" cy="12" r="10" /><path d="M12 8v4l3 2" /></svg>
            <h2 id="dia-food">{titulo}</h2>
          </header>
          <div className="perfis-corpo">
            <p><small>Visitas das 18h às 22h.</small></p>
            {trucksDoDia.length === 0 ? (
              <p>Nenhum food truck agendado neste dia.</p>
            ) : (
              <ul className="perfis-lista">
                {trucksDoDia.map((t, i) => (
                  <li className="perfis-linha" key={i}>
                    <div className="perfis-dados">
                      <span className="perfis-nome">{t.nome}</span>
                      <span className="perfis-papel">{ROTULO[t.categoria]}{t.minha ? ' · sua visita' : ''}</span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
            {vagasDoDiaSel && (
              <p><small>Vagas: salgado {vagasDoDiaSel.salgado} · doce {vagasDoDiaSel.doce} · livre {vagasDoDiaSel.livre}</small></p>
            )}
            <form action={agendarAcao} className="perfis-form">
              <label className="perfis-campo">
                <span className="perfis-campo-rotulo">Data da visita</span>
                <input type="date" name="data" required min={hoje} defaultValue={dataSelecionada} />
              </label>
              <button className="perfis-cadastrar" type="submit">Agendar visita</button>
            </form>
            <p><small>Tipo de comida do seu food truck: {ROTULO[tipo].toLowerCase()}.</small></p>
          </div>
        </section>
      )}

      {!dataSelecionada && (
        <p><small>Toque em um dia do calendário para ver os agendamentos e marcar sua visita.</small></p>
      )}
    </div>
  );
}
