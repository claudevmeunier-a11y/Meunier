import { comOrganizacao } from '@/src/nucleo/db';
import { Anel, BarraParte, IconeKpi, NumeroAnimado, Rosca, Tendencia } from './infograficos';
import { permissoesEfetivas } from '@/src/autorizacao/permissoes';
import { obterPool } from '@/src/nucleo/pool';
import { exigirAdministracao } from '@/src/site/sessao';
import { listarFichasAdmin, visitasMarcadasAdmin, visitasParaFaltaAdmin } from '@/src/servicos/food_truck_admin';
import { indicadoresMensaisFoodTruck, historicoMensalFoodTruck, periodoHistoricoFoodTruck, programacaoDoDia, fornecedoresComFoto } from '@/src/servicos/food_truck_central';
import { parametrosFoodTruck, textoHorario } from '@/src/servicos/food_truck_parametros';
import { painelFilaAdmin } from '@/src/servicos/food_truck_fila_admin';
import { agendaDoMes, vagasDoMes } from '@/src/servicos/food_truck';
import { nomeFornecedorEspecial } from '@/src/servicos/food_truck_especiais';
import { BotaoConfirmar } from '@/src/site/botao-confirmar';
import { CATEGORIAS_FT } from '@/src/site/barra_vagas_food_truck';
import { FotoFornecedor } from '@/src/site/admin/foto_fornecedor';
import { NavegacaoFoodTruck } from '@/src/site/admin/navegacao_food_truck';
import { CalendarioVagas } from '@/app/portal/food-truck/calendario-vagas';
import { cancelarVisitaAdminAcao, marcarFaltaAdminAcao } from './acoes';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Food Truck · Administração' };

const CAMINHO = '/admin/food-truck';
const ROTULO: Record<string, string> = { salgado: 'Salgado', doce: 'Doce', livre: 'Diversos' };
const SITUACAO_VISITA: Record<string, string> = {
  agendada: 'Agendada', confirmada: 'Confirmada', cancelada: 'Cancelada', liberada: 'Vaga liberada', falta: 'Falta registrada',
};
const SITUACAO_FILA: Record<string, string> = { aguardando: 'Aguardando vaga', convocada: 'Convocada · aguardando confirmação' };
const VISOES = ['fornecedores', 'visitas', 'fila', 'faltas'] as const;
type Visao = (typeof VISOES)[number];
const ICONE = { width: 18, height: 18, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true };
const IC = { viewBox: '0 0 24 24', width: 30, height: 30, fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true };

const dataBr = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString('pt-BR', { timeZone: 'UTC' });
const dataHoraBr = (iso: string) => new Date(iso).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'short' });

export default async function Pagina({ searchParams }: {
  searchParams: Promise<{ ok?: string; erro?: string; mes?: string; data?: string; ver?: string; visita?: string; aba?: string; evolucaoDe?: string; evolucaoAte?: string; detalhe?: string }>;
}) {
  const { ctx } = await exigirAdministracao();
  const pool = obterPool();
  const permissoes = await comOrganizacao(pool, ctx.organizacaoId, (c) => permissoesEfetivas(c, ctx));
  if (!permissoes.has('food_truck.gerenciar')) return <p role="alert">Sua conta não tem permissão para o Food Truck.</p>;
  const sp = await searchParams;
  // Dashboard e agenda são áreas distintas. Links antigos com data/mês continuam abrindo a agenda.
  const modoAgenda = sp.aba === 'agenda' || Boolean(sp.mes || sp.data || sp.visita || sp.ver);
  const abasDashboard = [
    { id: 'fornecedores', rotulo: 'Panorama dos fornecedores' },
    { id: 'evolucao', rotulo: 'Evolução' },
    { id: 'desempenho', rotulo: 'Desempenho' },
  ] as const;
  const detalhe = abasDashboard.find((a) => a.id === sp.detalhe)?.id ??
    (sp.evolucaoDe || sp.evolucaoAte ? 'evolucao' : 'fornecedores');
  const hoje = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
  const [anoAtual, mesAtual] = hoje.split('-').map(Number);
  const periodoPadrao = periodoHistoricoFoodTruck(anoAtual, mesAtual);
  let periodoEvolucao = periodoPadrao;
  let erroEvolucao: string | null = null;
  if (!modoAgenda) {
    try { periodoEvolucao = periodoHistoricoFoodTruck(anoAtual, mesAtual, sp.evolucaoDe, sp.evolucaoAte); }
    catch (e) { erroEvolucao = e instanceof Error ? e.message : 'Período inválido.'; }
  }
  const periodoPersonalizado = periodoEvolucao.inicio !== periodoPadrao.inicio || periodoEvolucao.fim !== periodoPadrao.fim;
  const mesBr = (v: string) => `${v.slice(5)}/${v.slice(0, 4)}`;
  const mesPedido = /^\d{4}-(0[1-9]|1[0-2])$/.test(sp.mes ?? '') ? sp.mes!.split('-').map(Number) : null;
  const dataValida = /^\d{4}-\d{2}-\d{2}$/.test(sp.data ?? '') ? sp.data! : null;
  const ano = mesPedido?.[0] ?? (dataValida ? Number(dataValida.slice(0, 4)) : anoAtual);
  const mes = mesPedido?.[1] ?? (dataValida ? Number(dataValida.slice(5, 7)) : mesAtual);
  const dataSel = dataValida ?? (ano === anoAtual && mes === mesAtual ? hoje : null);
  const visao: Visao | null = (VISOES as readonly string[]).includes(sp.ver ?? '') ? (sp.ver as Visao) : null;
  const podeDocumento = permissoes.has('food_truck.documentos');

  const parametros = await parametrosFoodTruck(pool, ctx.organizacaoId);
  const [indMes, vagasMes, fichas, agendaCompleta, historico] = await Promise.all([
    indicadoresMensaisFoodTruck(pool, ctx, ano, mes),
    vagasDoMes(pool, ctx.organizacaoId, ano, mes),
    listarFichasAdmin(pool, ctx),
    agendaDoMes(pool, ctx.organizacaoId, ctx.usuarioId, ano, mes, true),
    historicoMensalFoodTruck(pool, ctx, anoAtual, mesAtual, periodoEvolucao.inicio, periodoEvolucao.fim),
  ]);
  const fornecedoresPorCategoria = CATEGORIAS_FT.map((categoria) => ({
    categoria,
    total: fichas.filter((f) => f.tipoComida === categoria).length,
  }));
  const fornecedoresTotal = fichas.length;
  const fornecedoresComDocumento = fichas.filter((f) => f.temDocumento).length;
  const fornecedoresSemDocumento = fornecedoresTotal - fornecedoresComDocumento;
  const reservasAtivasMes = indMes.confirmados + indMes.aguardando;
  const percentualConfirmacao = reservasAtivasMes > 0 ? Math.round((indMes.confirmados / reservasAtivasMes) * 100) : 0;
  const comDocumento = new Set(fichas.filter((f) => f.temDocumento).map((f) => f.usuarioId));
  const prog = dataSel ? await programacaoDoDia(pool, ctx, dataSel) : null;
  const ativos = prog?.agendamentos.filter((a) => a.estado === 'agendada' || a.estado === 'confirmada') ?? [];
  const eventosGoogleDoDia = dataSel ? agendaCompleta.filter((e) => e.data === dataSel && e.estado === 'agenda_google') : [];
  const inativos = prog?.agendamentos.filter((a) => !ativos.includes(a)) ?? [];
  const selecionada = prog?.agendamentos.find((a) => a.id === sp.visita) ?? null;
  const comFoto = prog ? await fornecedoresComFoto(pool, ctx, [...ativos.map((a) => a.usuarioId), ...prog.fila.map((q) => q.usuarioId)]) : new Set<string>();
  const foto = (id: string) => (comFoto.has(id) ? `/admin/food-truck/foto/${id}` : null);
  const tituloBruto = dataSel ? new Date(`${dataSel}T00:00:00Z`).toLocaleDateString('pt-BR', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) : '';
  const titulo = tituloBruto.charAt(0).toUpperCase() + tituloBruto.slice(1);
  const mesLink = `${ano}-${String(mes).padStart(2, '0')}`;
  const ultimoDiaMes = new Date(Date.UTC(ano, mes, 0)).getUTCDate();
  const periodoMes = `de=${mesLink}-01&ate=${mesLink}-${String(ultimoDiaMes).padStart(2, '0')}`;
  const historicoMes = `/admin/food-truck/historico?${periodoMes}`;
  const base = `${CAMINHO}?mes=${mesLink}${dataSel ? `&data=${dataSel}` : ''}`;
  const comVisao = (v: Visao) => `${base}&ver=${v}#registros`;
  const retornoDia = `${base}${visao ? `&ver=${visao}` : ''}`;
  const horarioVisita = (v: { horario: { inicio: string; fim: string } | null }) => (v.horario ? `${v.horario.inicio.replace(':00', 'h')} às ${v.horario.fim.replace(':00', 'h')}` : textoHorario(parametros));

  return (
    <div className={`perfis-tela ft-central ft-campos${modoAgenda ? "" : " ft-dashboard-mobile ft-dashboard-compacto"}`}>
      <div className="perfis-titulo">
        <h1>Food Truck</h1>
        <span className="perfis-titulo-linha" aria-hidden="true" />
      </div>
      {!modoAgenda && <style>{`
        @media (max-width: 650px) {
          .ft-dashboard-mobile .ft-indicador-mensal { padding: 10px 9px; gap: 5px; }
          .ft-dashboard-mobile .ft-indicador-mensal span { font-size: .71rem; line-height: 1.25; }
          .ft-dashboard-mobile .ft-indicador-mensal strong { font-size: 1.52rem; line-height: 1.08; }
          .ft-dashboard-mobile .ft-indicador-mensal small { font-size: .63rem; line-height: 1.3; }
          .ft-dashboard-mobile .ft-dashboard-conteudo h2 { font-size: .98rem !important; }
          .ft-dashboard-mobile .ft-dashboard-conteudo h3 { font-size: .84rem !important; }
          .ft-dashboard-mobile .ft-dashboard-conteudo > .painel-cartao p,
          .ft-dashboard-mobile .ft-dashboard-conteudo > .painel-cartao span,
          .ft-dashboard-mobile .ft-dashboard-conteudo > .painel-cartao small,
          .ft-dashboard-mobile .ft-dashboard-conteudo > .painel-cartao th,
          .ft-dashboard-mobile .ft-dashboard-conteudo > .painel-cartao td { font-size: .74rem !important; }
          .ft-dashboard-mobile .ft-dashboard-conteudo strong { font-size: .82rem; }
          .ft-dashboard-mobile .ft-dashboard-conteudo .botao { font-size: .74rem; }
        }
      `}</style>}
      {modoAgenda && <style>{`
        /* Faixas e cartões da agenda administrativa: alinhamento entre colunas. */
        @media (min-width: 1051px) {
          .ft-dashboard-grade { align-items: stretch; }
          .ft-dashboard-grade .ft-central-dia { display: contents; }
          .ft-dashboard-grade .ft-central-agenda { grid-column: 1; grid-row: 1; }
          .ft-dashboard-grade .ft-data-card { grid-column: 2; grid-row: 1; }
          .ft-dashboard-grade .ft-paineis-apoio { grid-column: 2; grid-row: 2; margin-top: 0 !important; }
          .ft-dashboard-grade .ft-central-agenda > .painel-faixa,
          .ft-dashboard-grade .ft-central-dia .ft-data-faixa {
            min-height: 64px;
            padding: 8px 16px;
            gap: 12px;
          }
          .ft-dashboard-grade .ft-central-agenda > .painel-faixa h2,
          .ft-dashboard-grade .ft-central-dia .ft-data-faixa h2 {
            font-size: 1.15rem;
            line-height: 1.25;
            margin: 0;
          }
          .ft-dashboard-grade .ft-central-agenda > .painel-faixa svg,
          .ft-dashboard-grade .ft-central-dia .ft-data-faixa svg {
            width: 24px;
            height: 24px;
            flex: 0 0 24px;
          }
        }
        .ft-paineis-apoio { align-items: stretch; }
        .ft-paineis-apoio > section {
          margin: 0;
          min-width: 0;
          display: flex;
          flex-direction: column;
          gap: 8px;
          border: 0;
        }
        .ft-paineis-apoio > section > h3 {
          margin: 0;
          font-size: 1rem;
          line-height: 1.25;
          color: var(--ds-verde-escuro);
        }
        .ft-paineis-apoio > section > p { margin: 0; }
        .ft-paineis-apoio > section > a {
          margin-top: auto;
          padding-top: 4px;
          align-self: flex-start;
        }
        /* Datas e marcadores em duas linhas, alinhados à esquerda em qualquer tela. */
        .ft-central-agenda .cal-dia.cal-dia-neutro {
          flex-direction: column;
          align-items: flex-start;
          justify-content: flex-start;
          gap: 3px;
          min-height: 48px;
          padding-block: 4px;
        }
        .ft-central-agenda .cal-dia-identidade {
          display: flex;
          flex-direction: row;
          align-items: center;
          justify-content: flex-start;
          width: 100%;
        }
        .ft-central-agenda .cal-numero { text-align: left; }
        .ft-central-agenda .cal-pontos {
          display: flex;
          flex-flow: row wrap;
          align-items: center;
          justify-content: flex-start;
          gap: 2px;
          width: 100%;
          min-width: 0;
        }
        .ft-central-agenda .cal-pontos .cal-ponto {
          width: 7px;
          height: 7px;
          flex: 0 0 7px;
        }
        @media (max-width: 650px) {
          .ft-central-agenda .cal-dia.cal-dia-neutro { min-height: 40px; }
          .ft-central-agenda .cal-pontos .cal-ponto { width: 6px; height: 6px; flex-basis: 6px; }
        }
        @media (max-width: 380px) {
          .ft-central-agenda .cal-pontos .cal-ponto {
            width: 5px;
            height: 5px;
            flex-basis: 5px;
          }
        }
      `}</style>}
      <NavegacaoFoodTruck atual={modoAgenda ? "visao" : "inicio"} />
      {sp.ok && <p role="status" className="perfis-aviso">{sp.ok}</p>}
      {sp.erro && <p role="alert" className="perfis-aviso perfis-aviso-erro">{sp.erro}</p>}

      {!modoAgenda && <section className="ig-kpis" aria-label="Indicadores mensais do Food Truck">
        <a className="ig-kpi" style={{ ['--ig-cor' as string]: '#1d392b', ['--ig-i' as string]: 0 }} href={historicoMes}>
          <span className="ig-kpi-topo"><span className="ig-kpi-rotulo">Agendamentos no mês</span><IconeKpi chave="calendario" /></span>
          <NumeroAnimado valor={indMes.total} /><small>Todos os estados · {mesBr(mesLink)}</small>
          <Tendencia pontos={historico.slice(-12).map((h) => h.total)} rotulos={historico.slice(-12).map((h) => `${h.mes.slice(5)}/${h.mes.slice(2, 4)}`)} cor="#2f6b49" />
        </a>
        <a className="ig-kpi" style={{ ['--ig-cor' as string]: '#3f8a5c', ['--ig-i' as string]: 1 }} href={`${historicoMes}&reserva=confirmada`}>
          <span className="ig-kpi-topo"><span className="ig-kpi-rotulo">Confirmados</span><IconeKpi chave="confirmado" /></span>
          <NumeroAnimado valor={indMes.confirmados} /><small>Reservas confirmadas</small>
          <BarraParte valor={indMes.confirmados} total={indMes.total} cor="#3f8a5c" rotulo="Confirmados" />
        </a>
        <a className="ig-kpi" style={{ ['--ig-cor' as string]: '#c9a040', ['--ig-i' as string]: 2 }} href={`${historicoMes}&reserva=agendada`}>
          <span className="ig-kpi-topo"><span className="ig-kpi-rotulo">Aguardando confirmação</span><IconeKpi chave="relogio" /></span>
          <NumeroAnimado valor={indMes.aguardando} /><small>Reservas agendadas</small>
          <BarraParte valor={indMes.aguardando} total={indMes.total} cor="#c9a040" rotulo="Aguardando confirmação" />
        </a>
        <a className="ig-kpi" style={{ ['--ig-cor' as string]: '#c0504d', ['--ig-i' as string]: 3 }} href={`${historicoMes}&situacao=cancelada`}>
          <span className="ig-kpi-topo"><span className="ig-kpi-rotulo">Cancelados / liberados</span><IconeKpi chave="cancelado" /></span>
          <NumeroAnimado valor={indMes.cancelados} /><small>Vagas desmarcadas no mês</small>
          <BarraParte valor={indMes.cancelados} total={indMes.total} cor="#c0504d" rotulo="Cancelados ou liberados" />
        </a>
        <a className="ig-kpi" style={{ ['--ig-cor' as string]: '#3b7bb5', ['--ig-i' as string]: 4 }} href={`/admin/food-truck/fila?mes=${mesLink}`}>
          <span className="ig-kpi-topo"><span className="ig-kpi-rotulo">Fila de espera</span><IconeKpi chave="fila" /></span>
          <NumeroAnimado valor={indMes.fila} /><small>Aguardando ou convocados</small>
        </a>
      </section>}

      {!modoAgenda && (
        <div className="ft-dashboard-detalhes">
          <nav className="ft-dashboard-abas" aria-label="Detalhes do dashboard">
            {abasDashboard.map((a) => <a key={a.id} href={`${CAMINHO}?aba=dashboard&detalhe=${a.id}${periodoPersonalizado ? `&evolucaoDe=${periodoEvolucao.inicio}&evolucaoAte=${periodoEvolucao.fim}` : ''}`} aria-current={detalhe === a.id ? 'page' : undefined}>{a.rotulo}</a>)}
          </nav>
          <div className="ft-dashboard-conteudo" tabIndex={0} role="region" aria-label={abasDashboard.find(a => a.id === detalhe)?.rotulo}>
          {detalhe === 'fornecedores' && <section aria-labelledby="ft-fornecedores-dashboard">
            <h2 id="ft-fornecedores-dashboard" style={{ fontSize: '1.12rem', color: '#19422c', marginBottom: 12 }}>Panorama dos fornecedores</h2>
            <div className="ig-paineis">
              <section className="ig-painel" aria-labelledby="ig-categorias">
                <h3 id="ig-categorias">Fornecedores por categoria</h3>
                <Rosca titulo="Fornecedores por categoria" centro={fornecedoresTotal} legendaCentro="cadastrados"
                  fatias={fornecedoresPorCategoria.map(({ categoria, total }) => ({ rotulo: ROTULO[categoria], valor: total, href: `/admin/food-truck/fornecedores?categoria=${categoria}`,
                    cor: categoria === 'salgado' ? '#c9a040' : categoria === 'doce' ? '#d97b7b' : '#3f8a5c' }))} />
                <p className="ig-painel-rodape"><a href="/admin/food-truck/fornecedores">Ver todos os fornecedores ›</a></p>
              </section>
              <section className="ig-painel" aria-labelledby="ig-reservas">
                <h3 id="ig-reservas">Reservas do mês · {mesBr(mesLink)}</h3>
                <Rosca titulo="Reservas do mês por situação" centro={indMes.total} legendaCentro="agendamentos"
                  fatias={[
                    { rotulo: 'Confirmadas', valor: indMes.confirmados, cor: '#3f8a5c', href: `${historicoMes}&reserva=confirmada` },
                    { rotulo: 'Aguardando', valor: indMes.aguardando, cor: '#c9a040', href: `${historicoMes}&reserva=agendada` },
                    { rotulo: 'Canceladas', valor: indMes.cancelados, cor: '#c0504d', href: `${historicoMes}&situacao=cancelada` },
                  ]} />
                <p className="ig-painel-rodape"><span>Taxa de confirmação: <strong>{percentualConfirmacao}%</strong></span><span>Fila de espera: <strong>{indMes.fila}</strong></span></p>
              </section>
              <section className="ig-painel" aria-labelledby="ig-documentos">
                <h3 id="ig-documentos">Documentação</h3>
                <div className="ig-anel">
                  <Anel valor={fornecedoresComDocumento} total={fornecedoresTotal} cor="#6b5ca5" titulo="Fornecedores com documento anexado" />
                  <div className="ig-anel-texto">
                    <span><strong>{fornecedoresComDocumento}</strong> com documento</span>
                    <span><strong>{fornecedoresSemDocumento}</strong> sem documento</span>
                  </div>
                </div>
                <p className="ig-painel-rodape"><a href="/admin/food-truck/fornecedores?documento=enviado">Com documento ›</a></p>
              </section>
            </div>
          </section>}
          {detalhe === 'evolucao' && <section id="evolucao" className="painel-cartao" aria-labelledby="ft-historico-12" style={{ padding: 20, background: '#fff', scrollMarginTop: 130 }}>
            <h2 id="ft-historico-12" style={{ fontSize: '1.12rem', color: '#19422c', marginBottom: 6 }}>{periodoPersonalizado ? 'Evolução no período' : 'Evolução dos últimos 12 meses'}</h2>
            <p style={{ fontSize: '.83rem', color: '#536d5c', marginBottom: 12 }}>{mesBr(periodoEvolucao.inicio)} a {mesBr(periodoEvolucao.fim)} · Histórico de agendamentos, categorias e faltas.</p>
            <form action={`${CAMINHO}#evolucao`} method="get" className="lista-busca ft-filtros" style={{ marginBottom: 16, display: 'flex', flexWrap: 'wrap', alignItems: 'end', gap: 12 }}>
              <input type="hidden" name="aba" value="dashboard" />
              <input type="hidden" name="detalhe" value="evolucao" />
              <label>Mês inicial<input type="month" name="evolucaoDe" required min="1900-01" max="9999-12" defaultValue={periodoEvolucao.inicio} /></label>
              <label>Mês final<input type="month" name="evolucaoAte" required min="1900-01" max="9999-12" defaultValue={periodoEvolucao.fim} /></label>
              <button type="submit" className="botao">Filtrar</button>
              {(periodoPersonalizado || erroEvolucao) && <a className="botao botao-secundario" href={`${CAMINHO}?aba=dashboard&detalhe=evolucao#evolucao`}>Últimos 12 meses</a>}
            </form>
            {erroEvolucao && <p role="alert" className="perfis-aviso perfis-aviso-erro">{erroEvolucao} Exibindo os últimos 12 meses.</p>}
            <div style={{ overflowX: 'auto' }}>
              <div style={{ display: 'grid', gridTemplateColumns: `repeat(${Math.max(1, historico.length)}, minmax(42px, 1fr))`, alignItems: 'end', gap: 9, minWidth: Math.max(0, historico.length * 51), height: 190, paddingTop: 12 }}>
                {historico.map((item) => {
                  const maximo = Math.max(1, ...historico.map((h) => h.total));
                  return (
                    <div key={item.mes} style={{ display: 'flex', flexDirection: 'column', justifyContent: 'end', alignItems: 'center', height: '100%', gap: 5 }}>
                      <strong style={{ fontSize: '.77rem', color: '#19422c' }}>{item.total}</strong>
                      <div role="img" aria-label={`${item.mes}: ${item.total} agendamentos`} style={{ width: '100%', maxWidth: 36, minHeight: item.total ? 5 : 2, height: `${item.total ? Math.max(5, (item.total / maximo) * 125) : 2}px`, borderRadius: '5px 5px 0 0', background: '#77ad8c' }} />
                      <small style={{ color: '#536d5c', fontSize: '.69rem' }}>{item.mes.slice(5)}/{item.mes.slice(2, 4)}</small>
                    </div>
                  );
                })}
              </div>
            </div>
            <div style={{ overflowX: 'auto', marginTop: 18 }}>
              <table style={{ width: '100%', minWidth: 620, borderCollapse: 'collapse', fontSize: '.82rem', textAlign: 'right' }}>
                <thead><tr style={{ background: '#f1f5f1', color: '#24543a' }}>
                  {['Mês', 'Total', 'Confirmados', 'Pendentes', 'Cancelados', 'Faltas', 'Salgado', 'Doce', 'Diversos'].map((h) => <th key={h} scope="col" style={{ padding: '9px 7px', textAlign: h === 'Mês' ? 'left' : 'right' }}>{h}</th>)}
                </tr></thead>
                <tbody>{historico.map((h) => <tr key={h.mes} style={{ borderBottom: '1px solid #e5ece7' }}>
                  <th scope="row" style={{ padding: '9px 7px', textAlign: 'left' }}>{h.mes.slice(5)}/{h.mes.slice(0, 4)}</th>
                  {[h.total, h.confirmados, h.aguardando, h.cancelados, h.faltas, h.salgado, h.doce, h.livre].map((v, i) => <td key={i} style={{ padding: '9px 7px' }}>{v}</td>)}
                </tr>)}</tbody>
              </table>
            </div>
            <p style={{ color: '#536d5c', fontSize: '.77rem', marginTop: 12 }}>Categorias referentes aos agendamentos registrados, não à quantidade de fornecedores únicos. Faltas são registros com situação de falta.</p>
          </section>}
          {detalhe === 'desempenho' && <section aria-labelledby="ft-desempenho-dashboard" className="painel-cartao" style={{ padding: 20, background: '#fff' }}>
            <h2 id="ft-desempenho-dashboard" style={{ fontSize: '1.12rem', color: '#19422c', marginBottom: 16 }}>Desempenho dos agendamentos · {mesLink}</h2>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 190px), 1fr))', gap: 14, marginBottom: 18 }}>
              <div><span style={{ display: 'block', color: '#536d5c', fontSize: '.85rem' }}>Reservas ativas no mês</span><strong style={{ fontSize: '1.8rem', color: '#19422c' }}>{reservasAtivasMes}</strong></div>
              <div><span style={{ display: 'block', color: '#536d5c', fontSize: '.85rem' }}>Taxa de confirmação das reservas ativas</span><strong style={{ fontSize: '1.8rem', color: '#19422c' }}>{percentualConfirmacao}%</strong></div>
              <div><span style={{ display: 'block', color: '#536d5c', fontSize: '.85rem' }}>Fornecedores sem documento anexado</span><strong style={{ fontSize: '1.8rem', color: '#19422c' }}>{fornecedoresSemDocumento}</strong></div>
            </div>
            <h3 style={{ fontSize: '.95rem', color: '#19422c', marginBottom: 12 }}>Distribuição das reservas por situação</h3>
            {[
              { nome: 'Confirmadas', valor: indMes.confirmados, cor: '#76b48a' },
              { nome: 'Aguardando confirmação', valor: indMes.aguardando, cor: '#e3c56d' },
              { nome: 'Canceladas ou liberadas', valor: indMes.cancelados, cor: '#df9b9b' },
            ].map(({ nome, valor, cor }) => (
              <div key={nome} style={{ marginBottom: 13 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, fontSize: '.86rem', marginBottom: 5 }}>
                  <span>{nome}</span><strong>{valor} · {indMes.total ? Math.round(valor * 100 / indMes.total) : 0}%</strong>
                </div>
                <div style={{ background: '#edf1ee', height: 10, borderRadius: 999, overflow: 'hidden' }} role="progressbar" aria-label={nome} aria-valuemin={0} aria-valuemax={indMes.total} aria-valuenow={valor}>
                  <div style={{ width: `${indMes.total ? valor * 100 / indMes.total : 0}%`, height: '100%', background: cor, borderRadius: 999 }} />
                </div>
              </div>
            ))}
            <p style={{ color: '#536d5c', fontSize: '.78rem', marginTop: 8 }}>Percentuais calculados sobre os agendamentos registrados no mês. A fila de espera é contabilizada separadamente.</p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, marginTop: 16 }}>
              <a className="botao" href={`${CAMINHO}?aba=agenda&mes=${mesLink}#agenda-ft`}>Consultar agendamentos</a>
              <a className="botao" href="/admin/food-truck/fornecedores">Gerenciar fornecedores</a>
              <a className="botao" href="/admin/food-truck/fila">Consultar fila de espera</a>
            </div>
          </section>}
          </div>
        </div>
      )}

      {modoAgenda && <div className="ft-dashboard-grade">
      <section className="painel-cartao ft-central-agenda" aria-labelledby="agenda-ft">
        <header className="painel-faixa">
          <svg {...ICONE}><rect x="3" y="4" width="18" height="17" rx="2" /><path d="M3 9h18M8 2v4M16 2v4" /></svg>
          <h2 id="agenda-ft">Agenda</h2>
        </header>
        <div className="ft-central-corpo">
          <CalendarioVagas parametros={parametros} ano={ano} mes={mes} vagas={vagasMes} hoje={hoje} caminho={CAMINHO} diaSelecionado={dataSel} />
        </div>
      </section>

      {dataSel && prog && (
        <div className="ft-agenda-unica ft-central-dia">
        <section className="ft-data-card" aria-labelledby="dia-ft">
          <header className="ft-data-faixa">
            <svg {...ICONE} className="ft-data-icone"><rect x="3" y="4" width="18" height="17" rx="2" /><path d="M3 9h18M8 2v4M16 2v4" /></svg>
            <h2 id="dia-ft">
              <span className="ft-data-dia">{titulo}</span>
            </h2>
          </header>
          <div className="ft-data-corpo">
            <div className="ft-agenda-tabela-conteiner">
              <table className="ft-agenda-tabela">
                <thead>
                  <tr style={{ background: '#f1f5f1', color: '#24543a', textAlign: 'left' }}>
                    <th scope="col" style={{ padding: '11px 10px' }}>Horário</th>
                    <th scope="col" style={{ padding: '11px 10px' }}>Fornecedor</th>
                    <th scope="col" style={{ padding: '11px 10px' }}>Categoria</th>
                    <th scope="col" style={{ padding: '11px 10px' }}>Situação</th>
                  </tr>
                </thead>
                <tbody>
                  {ativos.map((a) => (
                    <tr key={a.id} style={{ borderBottom: '1px solid #e5ece7' }}>
                      <td data-label="Horário">{horarioVisita(a)}</td>
                      <td data-label="Fornecedor">
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                          <FotoFornecedor src={foto(a.usuarioId)} nome={a.nome} tamanho="pequena" />
                          <a href={`${retornoDia}&visita=${a.id}#detalhe`}>{a.nome}</a>
                        </span>
                      </td>
                      <td data-label="Categoria">{nomeFornecedorEspecial(a.nome) ? 'Especial' : ROTULO[a.categoria]}</td>
                      <td data-label="Situação"><StatusVisita estado={a.estado} /></td>
                    </tr>
                  ))}
                  {eventosGoogleDoDia.map((g, i) => (
                    <tr key={`google-${i}`} style={{ borderBottom: '1px solid #e5ece7' }}>
                      <td data-label="Horário">Não informado</td>
                      <td data-label="Fornecedor">{g.nome}</td>
                      <td data-label="Categoria">{nomeFornecedorEspecial(g.nome) ? 'Especial' : ROTULO[g.categoria]}</td>
                      <td data-label="Situação"><StatusVisita estado="agenda_google" /></td>
                    </tr>
                  ))}
                  {ativos.length === 0 && eventosGoogleDoDia.length === 0 && (
                    <tr><td colSpan={4} style={{ padding: 16, textAlign: 'center', color: '#5a7062' }}>Nenhum agendamento ativo nesta data.</td></tr>
                  )}
                </tbody>
              </table>
            </div>

          </div>
        </section>
        <div className="ft-paineis-apoio" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 245px), 1fr))', gap: 12, marginTop: 12 }}>
          <section className="ft-central-fila" aria-labelledby="fila-dia" style={{ margin: 0, padding: 14, borderRadius: 12, background: '#e8f2fa' }}>
            <h3 id="fila-dia" className="ft-fila-titulo">
              <span>Fila de espera</span>
              <span className="ft-fila-qtd">{prog.fila.length}</span>
            </h3>
            {prog.fila.length === 0 ? <p>Nenhum fornecedor na fila nesta data.</p> : (
              <ul className="ft-fila-lista">
                {prog.fila.map((q) => (
                  <li key={q.id} className="ft-fila-item">
                    <span className="ft-fila-posicao">{q.posicao ? `${q.posicao}º` : '—'}</span>
                    <span className="ft-fila-dados"><strong>{q.nome}</strong><small>{ROTULO[q.categoria]} · {SITUACAO_FILA[q.estado]}</small></span>
                  </li>
                ))}
              </ul>
            )}
            <a href="/admin/food-truck/fila">Gerenciar fila de espera</a>
          </section>
          <section className="ft-central-extra" aria-labelledby="cancelados-dia" style={{ padding: 14, borderRadius: 12, background: '#fbe8e8' }}>
            <h3 id="cancelados-dia">Cancelamentos e faltas ({inativos.length})</h3>
            {inativos.length === 0 ? <p>Nenhuma ocorrência nesta data.</p> : (
              <ul className="ft-central-lista">
                {inativos.map((a) => (
                  <li key={a.id}>
                    <a href={`${retornoDia}&visita=${a.id}#detalhe`}>{a.nome}</a>
                    <span>{ROTULO[a.categoria]}</span>
                    <StatusVisita estado={a.estado} />
                  </li>
                ))}
              </ul>
            )}
            <a href="/admin/food-truck/historico">Consultar histórico</a>
          </section>
        </div>
        </div>
      )}
      </div>}

      {modoAgenda && selecionada && dataSel && (
        <section className="painel-cartao ft-central-detalhe" id="detalhe" aria-labelledby="detalhe-ft">
          <header className="painel-faixa">
            <svg {...ICONE}><rect x="2" y="8" width="13" height="9" rx="1" /><path d="M15 11h4l3 3v3h-7" /><circle cx="6" cy="18" r="1.5" /><circle cx="18" cy="18" r="1.5" /></svg>
            <h2 id="detalhe-ft">Agendamento</h2>
            <a className="painel-faixa-acao" href={`${retornoDia}#dia-ft`}>Fechar</a>
          </header>
          <div className="ft-central-corpo">
            <dl className="ft-central-dados">
              <div><dt>Nome fantasia</dt><dd>{selecionada.nome}</dd></div>
              <div><dt>Categoria</dt><dd>{ROTULO[selecionada.categoria]}</dd></div>
              <div><dt>Responsável</dt><dd>{selecionada.responsavel ?? 'Não informado'}</dd></div>
              <div><dt>Contato</dt><dd>{selecionada.whatsapp ?? 'Não informado'}</dd></div>
              <div><dt>Data e horário</dt><dd>{dataBr(dataSel)} · {horarioVisita(selecionada)}</dd></div>
              <div><dt>Solicitado em</dt><dd>{dataHoraBr(selecionada.solicitadoEm)}</dd></div>
              <div><dt>Situação</dt><dd>{SITUACAO_VISITA[selecionada.estado] ?? selecionada.estado}</dd></div>
              {selecionada.estadoEm && <div><dt>Última alteração</dt><dd>{dataHoraBr(selecionada.estadoEm)}</dd></div>}
            </dl>
            <div className="ft-central-acoes">
              <a className="botao" href={`/admin/food-truck/fornecedores/${selecionada.usuarioId}`}>Consultar cadastro do fornecedor</a>
              {podeDocumento && comDocumento.has(selecionada.usuarioId) && (
                <a className="botao" href={`/admin/food-truck/fornecedores/${selecionada.usuarioId}#ficha-doc`}>Consultar documentação</a>
              )}
              {(selecionada.estado === 'agendada' || selecionada.estado === 'confirmada') && dataSel >= hoje && (
                <form action={cancelarVisitaAdminAcao}>
                  <input type="hidden" name="id" value={selecionada.id} />
                  <input type="hidden" name="retorno" value={retornoDia} />
                  <BotaoConfirmar className="botao botao-perigo" mensagem={`Cancelar a visita de ${selecionada.nome} em ${dataBr(dataSel)}? A vaga será liberada para a fila de espera.`}>Cancelar agendamento</BotaoConfirmar>
                </form>
              )}
              {selecionada.estado === 'confirmada' && dataSel <= hoje && (
                <form action={marcarFaltaAdminAcao}>
                  <input type="hidden" name="id" value={selecionada.id} />
                  <input type="hidden" name="retorno" value={retornoDia} />
                  <BotaoConfirmar className="botao botao-perigo" mensagem={`Registrar falta de ${selecionada.nome} em ${dataBr(dataSel)}? O fornecedor fica bloqueado; conforme as regras em Parametrização, as visitas do período podem ser canceladas.`}>Registrar falta</BotaoConfirmar>
                </form>
              )}
            </div>
          </div>
        </section>
      )}

      {modoAgenda && visao && <Registros visao={visao} hoje={hoje} podeDocumento={podeDocumento} retorno={`${base}&ver=${visao}`} />}
    </div>
  );
}

/** Registros filtrados pelo indicador selecionado (preserva as listas da página anterior). */
async function Registros({ visao, hoje, podeDocumento, retorno }: { visao: Visao; hoje: string; podeDocumento: boolean; retorno: string }) {
  const { ctx } = await exigirAdministracao();
  const pool = obterPool();
  const titulo = { fornecedores: 'Fornecedores cadastrados', visitas: 'Visitas agendadas', fila: 'Fila de espera', faltas: 'Faltas pendentes de tratamento' }[visao];
  let corpo: React.ReactNode;
  if (visao === 'fornecedores') {
    const fichas = await listarFichasAdmin(pool, ctx);
    corpo = fichas.length === 0 ? <p className="perfis-vazio">Nenhum Food Truck cadastrado.</p> : (
      <ul className="ft-central-lista">
        {fichas.map((f) => (
          <li key={f.usuarioId}>
            <a href={`/admin/food-truck/fornecedores/${f.usuarioId}`}><strong>{f.nome}</strong></a>
            <span>{ROTULO[f.tipoComida]} · {f.responsavelNome}</span>
            <span>{f.whatsapp} · placa {f.placa}</span>
            {podeDocumento && f.temDocumento && <a className="botao" href={`/admin/food-truck/documento/${f.usuarioId}`}>Documento</a>}
          </li>
        ))}
      </ul>
    );
  } else if (visao === 'visitas' || visao === 'faltas') {
    const lista = visao === 'visitas' ? await visitasMarcadasAdmin(pool, ctx, hoje) : await visitasParaFaltaAdmin(pool, ctx, hoje);
    corpo = lista.length === 0 ? <p className="perfis-vazio">{visao === 'visitas' ? 'Nenhuma visita marcada a partir de hoje.' : 'Nenhuma visita confirmada pendente de falta.'}</p> : (
      <ul className="ft-central-lista">
        {lista.map((v) => (
          <li key={v.id}>
            <a href={`${CAMINHO}?mes=${v.data.slice(0, 7)}&data=${v.data}&ver=${visao}&visita=${v.id}#detalhe`}><strong>{v.nome}</strong></a>
            <span>{dataBr(v.data)} · {ROTULO[v.categoria]}</span>
            {visao === 'faltas' && (
              <form action={marcarFaltaAdminAcao}>
                <input type="hidden" name="id" value={v.id} />
                <input type="hidden" name="retorno" value={retorno} />
                <BotaoConfirmar className="botao botao-perigo" mensagem={`Registrar falta de ${v.nome} em ${dataBr(v.data)}? O fornecedor fica bloqueado; conforme as regras em Parametrização, as visitas do período podem ser canceladas.`}>Registrar falta</BotaoConfirmar>
              </form>
            )}
          </li>
        ))}
      </ul>
    );
  } else {
    const { inscricoes } = await painelFilaAdmin(pool, ctx, hoje);
    corpo = inscricoes.length === 0 ? <p className="perfis-vazio">Ninguém na fila de espera.</p> : (
      <ul className="ft-central-lista">
        {inscricoes.map((q) => (
          <li key={q.id}>
            <a href={`${CAMINHO}?mes=${q.data.slice(0, 7)}&data=${q.data}&ver=fila#dia-ft`}><strong>{dataBr(q.data)} · {ROTULO[q.categoria]}</strong></a>
            <span>{q.protocolo ? `Protocolo ${q.protocolo}` : 'Sem protocolo'}{q.posicao ? ` · ${q.posicao}º na fila` : ''}</span>
            <span className="ft-vaga-situacao">{SITUACAO_FILA[q.estado] ?? q.estado}</span>
          </li>
        ))}
      </ul>
    );
  }
  return (
    <section className="painel-cartao" id="registros" aria-labelledby="registros-ft">
      <header className="painel-faixa"><h2 id="registros-ft">{titulo}</h2><a className="painel-faixa-acao" href={retorno.replace(/&ver=\w+/, '')}>Fechar</a></header>
      <div className="ft-central-corpo">{corpo}</div>
    </section>
  );
}

/** Situação da vaga com cor, ícone e texto (a cor nunca vem sozinha). Usa só os estados existentes. */
function StatusVisita({ estado }: { estado: string }) {
  const cfg: Record<string, { classe: string; texto: string; icone: React.ReactNode }> = {
    confirmada: { classe: 'ft-status-ok', texto: 'Confirmada', icone: <path d="M5 12.5l4.5 4.5L19 7.5" /> },
    agenda_google: { classe: 'ft-status-pendente', texto: 'Agenda Oficial', icone: <><rect x="3" y="4" width="18" height="17" rx="2" /><path d="M3 9h18" /></> },
    agendada: { classe: 'ft-status-pendente', texto: 'Pendente de confirmação', icone: <><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></> },
    reservada: { classe: 'ft-status-pendente', texto: 'Aguardando resposta', icone: <><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></> },
    disponivel: { classe: 'ft-status-neutro', texto: 'Disponível', icone: <path d="M12 6v12M6 12h12" /> },
    cancelada: { classe: 'ft-status-cancelada', texto: 'Cancelada', icone: <path d="M7 7l10 10M17 7L7 17" /> },
    liberada: { classe: 'ft-status-cancelada', texto: 'Vaga liberada', icone: <path d="M7 7l10 10M17 7L7 17" /> },
    falta: { classe: 'ft-status-cancelada', texto: 'Falta registrada', icone: <><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5v5M12 16v.5" /></> },
  };
  const c = cfg[estado] ?? { classe: 'ft-status-neutro', texto: SITUACAO_VISITA[estado] ?? estado, icone: null };
  return (
    <span className={`ft-status ${c.classe}`}>
      <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{c.icone}</svg>
      {c.texto}
    </span>
  );
}
