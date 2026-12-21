import { comOrganizacao } from '@/src/nucleo/db';
import { permissoesEfetivas } from '@/src/autorizacao/permissoes';
import { obterPool } from '@/src/nucleo/pool';
import { exigirAdministracao } from '@/src/site/sessao';
import { listarFichasAdmin, visitasMarcadasAdmin, visitasParaFaltaAdmin } from '@/src/servicos/food_truck_admin';
import { indicadoresFoodTruck, programacaoDoDia, fornecedoresComFoto, JANELA_FALTAS_DIAS } from '@/src/servicos/food_truck_central';
import { capacidadeDiaria, parametrosFoodTruck, textoHorario } from '@/src/servicos/food_truck_parametros';
import { painelFilaAdmin } from '@/src/servicos/food_truck_fila_admin';
import { agendaDoMes, reservasDaFilaNoDia, vagasDoMes, type CategoriaFoodTruck } from '@/src/servicos/food_truck';
import { BotaoConfirmar } from '@/src/site/botao-confirmar';
import { CATEGORIAS_FT, NOME_GRUPO_FT } from '@/src/site/barra_vagas_food_truck';
import { FotoFornecedor } from '@/src/site/admin/foto_fornecedor';
import { IndicadorGerencial } from '@/src/site/admin/indicador';
import { NavegacaoFoodTruck } from '@/src/site/admin/navegacao_food_truck';
import { CalendarioVagas } from '@/app/portal/food-truck/calendario-vagas';
import { cancelarVisitaAdminAcao, marcarFaltaAdminAcao } from './acoes';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Central do Food Truck · Administração' };

const CAMINHO = '/admin/food-truck';
const ROTULO: Record<string, string> = { salgado: 'Salgado', doce: 'Doce', livre: 'Livre' };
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
  searchParams: Promise<{ ok?: string; erro?: string; mes?: string; data?: string; ver?: string; visita?: string; aba?: string }>;
}) {
  const { ctx } = await exigirAdministracao();
  const pool = obterPool();
  const permissoes = await comOrganizacao(pool, ctx.organizacaoId, (c) => permissoesEfetivas(c, ctx));
  if (!permissoes.has('food_truck.gerenciar')) return <p role="alert">Sua conta não tem permissão para o Food Truck.</p>;
  const sp = await searchParams;
  // Dashboard e agenda são áreas distintas. Links antigos com data/mês continuam abrindo a agenda.
  const modoAgenda = sp.aba === 'agenda' || Boolean(sp.mes || sp.data || sp.visita || sp.ver);
  const hoje = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
  const [anoAtual, mesAtual] = hoje.split('-').map(Number);
  const mesPedido = /^\d{4}-(0[1-9]|1[0-2])$/.test(sp.mes ?? '') ? sp.mes!.split('-').map(Number) : null;
  const dataValida = /^\d{4}-\d{2}-\d{2}$/.test(sp.data ?? '') ? sp.data! : null;
  const ano = mesPedido?.[0] ?? (dataValida ? Number(dataValida.slice(0, 4)) : anoAtual);
  const mes = mesPedido?.[1] ?? (dataValida ? Number(dataValida.slice(5, 7)) : mesAtual);
  const dataSel = dataValida ?? (ano === anoAtual && mes === mesAtual ? hoje : null);
  const visao: Visao | null = (VISOES as readonly string[]).includes(sp.ver ?? '') ? (sp.ver as Visao) : null;
  const podeDocumento = permissoes.has('food_truck.documentos');

  const parametros = await parametrosFoodTruck(pool, ctx.organizacaoId);
  const [ind, vagasMes, fichas, agendaCompleta] = await Promise.all([
    indicadoresFoodTruck(pool, ctx, hoje),
    vagasDoMes(pool, ctx.organizacaoId, ano, mes),
    listarFichasAdmin(pool, ctx),
    agendaDoMes(pool, ctx.organizacaoId, ctx.usuarioId, ano, mes),
  ]);
  const comDocumento = new Set(fichas.filter((f) => f.temDocumento).map((f) => f.usuarioId));
  const prog = dataSel ? await programacaoDoDia(pool, ctx, dataSel) : null;
  const reservas = dataSel ? await reservasDaFilaNoDia(pool, ctx.organizacaoId, dataSel) : { salgado: 0, doce: 0, livre: 0 };
  const ativos = prog?.agendamentos.filter((a) => a.estado === 'agendada' || a.estado === 'confirmada') ?? [];
  const eventosGoogleDoDia = dataSel ? agendaCompleta.filter((e) => e.data === dataSel && e.estado === 'agenda_google') : [];
  const inativos = prog?.agendamentos.filter((a) => !ativos.includes(a)) ?? [];
  const ocupadas = Object.fromEntries(CATEGORIAS_FT.map((c) => [c, ativos.filter((a) => a.categoria === c).length])) as Record<CategoriaFoodTruck, number>;
  const capacidade = capacidadeDiaria(parametros);
  const livres = dataSel ? CATEGORIAS_FT.reduce((t, c) => t + (vagasMes[dataSel]?.[c] ?? Math.max(0, parametros.vagas[c] - ocupadas[c] - reservas[c])), 0) : 0;
  const selecionada = prog?.agendamentos.find((a) => a.id === sp.visita) ?? null;
  const comFoto = prog ? await fornecedoresComFoto(pool, ctx, [...ativos.map((a) => a.usuarioId), ...prog.fila.map((q) => q.usuarioId)]) : new Set<string>();
  const foto = (id: string) => (comFoto.has(id) ? `/admin/food-truck/foto/${id}` : null);
  const ocupadasTotal = capacidade - livres;
  const percentual = capacidade > 0 ? Math.min(100, Math.round((ocupadasTotal / capacidade) * 100)) : 0;
  const tituloBruto = dataSel ? new Date(`${dataSel}T00:00:00Z`).toLocaleDateString('pt-BR', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) : '';
  const titulo = tituloBruto.charAt(0).toUpperCase() + tituloBruto.slice(1);
  const mesLink = `${ano}-${String(mes).padStart(2, '0')}`;
  const base = `${CAMINHO}?mes=${mesLink}${dataSel ? `&data=${dataSel}` : ''}`;
  const comVisao = (v: Visao) => `${base}&ver=${v}#registros`;
  const retornoDia = `${base}${visao ? `&ver=${visao}` : ''}`;
  const horarioVisita = (v: { horario: { inicio: string; fim: string } | null }) => (v.horario ? `${v.horario.inicio.replace(':00', 'h')} às ${v.horario.fim.replace(':00', 'h')}` : textoHorario(parametros));

  return (
    <div className="perfis-tela ft-central ft-campos">
      <div className="perfis-titulo">
        <h1>Central do Food Truck</h1>
        <span className="perfis-titulo-linha" aria-hidden="true" />
      </div>
      <NavegacaoFoodTruck atual={modoAgenda ? "visao" : "inicio"} />
      {sp.ok && <p role="status" className="perfis-aviso">{sp.ok}</p>}
      {sp.erro && <p role="alert" className="perfis-aviso perfis-aviso-erro">{sp.erro}</p>}

      {!modoAgenda && <section className="painel-indicadores" aria-label="Indicadores do Food Truck">
        <IndicadorGerencial href="/admin/food-truck/fornecedores?atividade=ativo" rotulo="Fornecedores ativos" valor={ind.fornecedores} periodo="Agendaram nos últimos 90 dias" tom="verde"
          icone={<svg {...IC}><rect x="2" y="8" width="13" height="9" rx="1" /><path d="M15 11h4l3 3v3h-7" /><circle cx="6" cy="18" r="1.5" /><circle cx="18" cy="18" r="1.5" /></svg>} />
        <IndicadorGerencial href={comVisao('visitas')} ativo={visao === 'visitas'} rotulo="Visitas agendadas" valor={ind.visitasAgendadas} periodo="De hoje em diante" tom="dourado"
          icone={<svg {...IC}><rect x="3" y="4" width="18" height="17" rx="2" /><path d="M3 9h18M8 2v4M16 2v4" /></svg>} />
        <IndicadorGerencial href={comVisao('fila')} ativo={visao === 'fila'} rotulo="Na fila de espera" valor={ind.naFila} periodo="Datas de hoje em diante" tom="dourado"
          icone={<svg {...IC}><circle cx="9" cy="8" r="3" /><path d="M3 20c0-3 3-5 6-5s6 2 6 5M17 11h4M17 15h4" /></svg>} />
        <IndicadorGerencial href="/admin/food-truck/comparecimento?situacao=aguardando" rotulo="Faltas pendentes de tratamento" valor={ind.faltasPendentes} periodo={`Últimos ${JANELA_FALTAS_DIAS} dias`} tom="vermelho"
          icone={<svg {...IC}><path d="M12 3 2 20h20zM12 10v4M12 17.5v.5" /></svg>} />
      </section>}

      {false && (
        <section className="painel-cartao" aria-label="Acessos rápidos do Food Truck">
          <header className="painel-faixa"><h2>Gestão do Food Truck</h2></header>
          <div className="ft-central-corpo">
            <p>Consulte os indicadores acima ou escolha uma área para continuar.</p>
            <div className="ft-central-acoes">
              <a className="botao" href="/admin/food-truck?aba=agenda#agenda-ft">Consultar agendamentos</a>
              <a className="botao" href="/admin/food-truck/fornecedores">Consultar fornecedores</a>
              <a className="botao" href="/admin/food-truck/fila">Ver fila de espera</a>
            </div>
          </div>
        </section>
      )}

      <div className="ft-dashboard-grade">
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
            <div className="ft-ocupacao">
              <div className="ft-ocupacao-texto">
                <span className="ft-ocupacao-rotulo">Ocupação das vagas</span>
                {livres === 0
                  ? <span className="ft-chip ft-chip-completa">Agenda completa</span>
                  : <span className="ft-chip ft-chip-livres">{livres} {livres === 1 ? 'vaga disponível' : 'vagas disponíveis'}</span>}
              </div>
              <strong className="ft-ocupacao-numero" aria-label={`${ocupadasTotal} de ${capacidade} vagas ocupadas`}>{ocupadasTotal}/{capacidade}</strong>
              <div className="ft-ocupacao-barra" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percentual} aria-label="Ocupação do dia">
                <span style={{ width: `${percentual}%` }} />
              </div>
            </div>

            <ul className="ft-cards-vagas">
              {CATEGORIAS_FT.flatMap((c) => {
                const doGrupo = ativos.filter((a) => a.categoria === c);
                const doGoogle = eventosGoogleDoDia.filter((e) => e.categoria === c);
                return Array.from({ length: parametros.vagas[c] }, (_, i) => {
                  const a = doGrupo[i];
                  const g = !a ? doGoogle[i - doGrupo.length] : undefined;
                  const reservada = !a && !g && i < doGrupo.length + doGoogle.length + reservas[c];
                  const rotulo = `${NOME_GRUPO_FT[c]} · Vaga ${String(i + 1).padStart(2, '0')}`;
                  return (
                    <li key={`${c}-${i}`} className={`ft-card-vaga${a || g ? '' : ' ft-card-livre'}${a && a.id === selecionada?.id ? ' ft-card-selecionado' : ''}`}>
                      <span className="ft-card-rotulo">{rotulo}</span>
                      {a ? (
                        <>
                          <FotoFornecedor src={foto(a.usuarioId)} nome={a.nome} />
                          <a className="ft-card-nome" href={`${retornoDia}&visita=${a.id}#detalhe`} title={a.nome}>{a.nome}</a>
                          <span className="ft-card-horario">{horarioVisita(a)}</span>
                          <StatusVisita estado={a.estado} />
                        </>
                      ) : g ? (
                        <>
                          <FotoFornecedor src={null} nome={g.nome} />
                          <span className="ft-card-nome" title={g.nome}>{g.nome}</span>
                          <span className="ft-card-horario">Agendamento da Agenda Oficial</span>
                          <StatusVisita estado="agenda_google" />
                        </>
                      ) : (
                        <>
                          <span className="ft-foto ft-foto-normal ft-foto-vazia" aria-hidden="true">
                            <svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg>
                          </span>
                          <span className="ft-card-nome ft-card-nome-vazio">{reservada ? 'Reservada pela fila' : 'Vaga disponível'}</span>
                          {reservada ? <StatusVisita estado="reservada" /> : <StatusVisita estado="disponivel" />}
                        </>
                      )}
                    </li>
                  );
                });
              })}
            </ul>

            {inativos.length > 0 && (
              <details className="ft-central-extra">
                <summary>Cancelamentos e faltas da data ({inativos.length})</summary>
                <ul className="ft-central-lista">
                  {inativos.map((a) => (
                    <li key={a.id}>
                      <a href={`${retornoDia}&visita=${a.id}#detalhe`}>{a.nome}</a>
                      <span>{ROTULO[a.categoria]}</span>
                      <StatusVisita estado={a.estado} />
                    </li>
                  ))}
                </ul>
              </details>
            )}

            <section className="ft-central-fila" aria-labelledby="fila-dia">
              <h3 id="fila-dia" className="ft-fila-titulo">
                <svg {...ICONE} width={18} height={18} aria-hidden="true"><path d="M4 6h16M4 12h10M4 18h7" /></svg>
                <span className="ft-fila-titulo-texto">Fila de espera
                  {prog.fila.length === 0 && <small>Nenhum fornecedor na fila de espera para esta data.</small>}
                </span>
                <span className="ft-fila-qtd" aria-label={`${prog.fila.length} na fila`}>{prog.fila.length}</span>
              </h3>
              {prog.fila.length > 0 && (
                <ul className="ft-fila-lista">
                  {prog.fila.map((q) => (
                    <li key={q.id} className="ft-fila-item">
                      <span className="ft-fila-posicao">{q.posicao ? `${q.posicao}º` : '—'}</span>
                      <FotoFornecedor src={foto(q.usuarioId)} nome={q.nome} tamanho="pequena" />
                      <span className="ft-fila-dados">
                        <strong title={q.nome}>{q.nome}</strong>
                        <small>{ROTULO[q.categoria]} · entrou em {dataHoraBr(q.ingressoEm)}{q.protocolo ? ` · ${q.protocolo}` : ''}</small>
                      </span>
                      <span className={`ft-status ${q.estado === 'convocada' ? 'ft-status-pendente' : 'ft-status-neutro'}`}>
                        {SITUACAO_FILA[q.estado]}{q.prazoEm ? ` até ${dataHoraBr(q.prazoEm)}` : ''}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </section>
        </div>
      )}
      </div>

      {selecionada && dataSel && (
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
