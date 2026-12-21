import './status-vagas.css';
import { redirect } from 'next/navigation';
import { sessaoBase } from '@/src/site/sessao';
import { comOrganizacao } from '@/src/nucleo/db';
import { exigir } from '@/src/autorizacao/permissoes';
import { ErroAutorizacao } from '@/src/nucleo/erros';
import { obterPool } from '@/src/nucleo/pool';
import { agendaDoMes, filaDoDiaPorCategoria, motivoLimiteAgendamentoFoodTruck, reservasDaFilaNoDia, vagasDoMes, type CategoriaFoodTruck } from '@/src/servicos/food_truck';
import { regulamentoPendente } from '@/src/servicos/regulamentos';
import { lerFicha } from '@/src/servicos/food_truck_ficha';
import { podeConfirmarPresenca } from '@/src/servicos/food_truck_automacao';
import { situacaoFila } from '@/src/servicos/food_truck_fila';
import { agendarAcao, cancelarVisitaAcao, confirmarVagaAcao, confirmarVisitaAcao, entrarFilaAcao, recusarVagaAcao, sairDaFilaAcao } from '../acoes';
import { AcaoConfirmada } from '../acao-confirmada';
import { bloqueioPorCadastro } from '@/src/servicos/food_truck_aprovacao';
import { capacidadeDiaria, parametrosFoodTruck, textoHorario } from '@/src/servicos/food_truck_parametros';
import { CalendarioVagas } from '../calendario-vagas';
import { AceiteRegulamento, ICONE } from '../componentes';
import { BarraVagasFoodTruck } from '@/src/site/barra_vagas_food_truck';
import { selecionarDataAgendaFornecedor } from '@/src/site/agenda_food_truck_data';
import { hojeSaoPaulo } from '@/src/painel/datas';

const CATEGORIAS: CategoriaFoodTruck[] = ['salgado', 'doce', 'livre'];
const NOME_GRUPO: Record<CategoriaFoodTruck, string> = { salgado: 'Salgados', doce: 'Doce', livre: 'Diversos' };
const ROTULO_CURTO: Record<CategoriaFoodTruck, string> = { salgado: 'Salgado', doce: 'Doce', livre: 'Diversos' };

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Agendar visita · Golden Park Ecolazer Residence' };

const ROTULO_STATUS = { confirmada: 'Confirmado', agendada: 'A confirmar', cancelada: 'Cancelado', fila: 'Fila de espera' } as const;

/** Ícone gastronômico quando o fornecedor ainda não cadastrou foto. */
function iconeComida(especialidade: string | null, nome: string): string {
  const texto = `${especialidade ?? ''} ${nome}`.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const opcoes: [RegExp, string][] = [
    [/pizza|pizzaria|calzone/, '🍕'],
    [/hamburg|burger|lanche|x-salada|hot dog|cachorro.quente/, '🍔'],
    [/esfiha|esfirra|arabe|kibe/, '🥙'],
    [/pastel/, '🥟'],
    [/churras|espet|carne|costela|brasa/, '🍖'],
    [/batata|frita/, '🍟'],
    [/sushi|japones|temaki/, '🍣'],
    [/taco|mexican/, '🌮'],
    [/acai|sorvete|gelato/, '🍨'],
    [/bolo|cupcake|confeit/, '🧁'],
    [/pudim|flan/, '🍮'],
    [/doce|brigadeiro|chocolate|trufa/, '🍫'],
    [/crepe|waffle|panqueca/, '🥞'],
    [/milho|pipoca/, '🍿'],
    [/cafe|coffee/, '☕'],
    [/suco|vitamina/, '🥤'],
    [/fruta|verdura|hortifruti/, '🍎'],
  ];
  return opcoes.find(([padrao]) => padrao.test(texto))?.[1] ?? '🚚';
}

export default async function Pagina({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string; mes?: string; data?: string }> }) {
  const { ok, erro, mes: mesParam, data: dataParam } = await searchParams;
  const sessao = await sessaoBase();
  // Sem sessão (ex.: link do e-mail aberto no celular): vai para o login e volta para esta tela.
  if (!sessao) redirect('/entrar?destino=/portal/food-truck/agendar');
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
        <h1 className="ft-titulo-compacto">Agendar visita</h1>
        <p role="alert" className="perfis-aviso perfis-aviso-erro">Finalize o cadastro do seu Food Truck para agendar visitas.</p>
        <p><a className="ft-agendar-minha" href="/portal/food-truck/ficha">Completar cadastro</a></p>
      </div>
    );
  }

  const versaoPendente = await regulamentoPendente(pool, sessao.ctx.organizacaoId, sessao.ctx.usuarioId);
  const hoje = hojeSaoPaulo();
  const { ano, mes, dataSelecionada } = selecionarDataAgendaFornecedor(hoje, mesParam, dataParam);
  const parametros = await parametrosFoodTruck(pool, sessao.ctx.organizacaoId);
  const HORARIO_TEXTO = textoHorario(parametros);
  const vagasMes = await vagasDoMes(pool, sessao.ctx.organizacaoId, ano, mes);
  const agenda = await agendaDoMes(pool, sessao.ctx.organizacaoId, sessao.ctx.usuarioId, ano, mes);
  const tipo = ficha.tipoComida;
  const trucksDoDia = dataSelecionada ? agenda.filter((a) => a.data === dataSelecionada) : [];
  const vagasDoDiaSel = dataSelecionada ? vagasMes[dataSelecionada] : undefined;
  const tituloBruto = dataSelecionada
    ? new Date(`${dataSelecionada}T00:00:00Z`).toLocaleDateString('pt-BR', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long' })
    : null;
  const titulo = tituloBruto ? tituloBruto.charAt(0).toUpperCase() + tituloBruto.slice(1) : null;
  const reservas = dataSelecionada ? await reservasDaFilaNoDia(pool, sessao.ctx.organizacaoId, dataSelecionada) : { salgado: 0, doce: 0, livre: 0 };
  const bloqueioCadastro = bloqueioPorCadastro(ficha.situacaoCadastro);
  const minhaVisita = trucksDoDia.find((t) => t.minha) ?? null;
  const motivoLimite = dataSelecionada && !minhaVisita
    ? await motivoLimiteAgendamentoFoodTruck(pool, sessao.ctx.organizacaoId, sessao.ctx.usuarioId, dataSelecionada, parametros)
    : null;
  const minhasVisitas = agenda.flatMap<{ data: string; estado: 'agendada' | 'confirmada' }>((a) => a.minha && (a.estado === 'agendada' || a.estado === 'confirmada') ? [{ data: a.data, estado: a.estado }] : []);
  const dataBr = dataSelecionada ? dataSelecionada.split('-').reverse().join('/') : '';

  const livresCategoria = vagasDoDiaSel?.[tipo] ?? 0;
  const filaDoDia = dataSelecionada ? await filaDoDiaPorCategoria(pool, sessao.ctx.organizacaoId, dataSelecionada) : { salgado: [], doce: [], livre: [] };
  const situacaoDaFila = dataSelecionada ? await situacaoFila(pool, sessao.ctx.organizacaoId, sessao.ctx.usuarioId, dataSelecionada, tipo) : null;
  const livres = CATEGORIAS.reduce((t, c) => t + (vagasDoDiaSel?.[c] ?? 0), 0);
  const capacidade = capacidadeDiaria(parametros);

  return (
    <div className="ft-agenda-unica ft-campos">
      <style>{`
        /* Agenda do fornecedor: padrão compacto de datas e marcadores no celular. */
        @media (max-width: 650px) {
          .ft-agenda-unica .ft-agenda-calendario .cal-dia.cal-dia-neutro {
            flex-direction: column;
            align-items: flex-start;
            justify-content: flex-start;
            gap: 3px;
            min-height: 40px;
            padding-block: 4px;
          }
          .ft-agenda-unica .ft-agenda-calendario .cal-dia-identidade {
            display: flex;
            align-items: center;
            justify-content: flex-start;
            width: 100%;
          }
          .ft-agenda-unica .ft-agenda-calendario .cal-numero { text-align: left; }
          .ft-agenda-unica .ft-agenda-calendario .cal-pontos {
            display: flex;
            flex-flow: row wrap;
            align-items: center;
            justify-content: flex-start;
            gap: 2px;
            width: 100%;
            min-width: 0;
          }
          .ft-agenda-unica .ft-agenda-calendario .cal-pontos .cal-ponto {
            width: 6px;
            height: 6px;
            flex: 0 0 6px;
          }
        }
        @media (max-width: 380px) {
          .ft-agenda-unica .ft-agenda-calendario .cal-pontos .cal-ponto {
            width: 5px;
            height: 5px;
            flex-basis: 5px;
          }
        }
      `}</style>
      <h1 className="ft-agenda-instrucao">Selecione a data pretendida</h1>
      {ok && <p role="status" className="perfis-aviso ft-aviso">{ok}</p>}
      {erro && <p role="alert" className="perfis-aviso perfis-aviso-erro ft-aviso">{erro}</p>}
      {versaoPendente && <AceiteRegulamento versao={versaoPendente} />}

      <div className="ft-agenda-calendario">
        <CalendarioVagas parametros={parametros} ano={ano} mes={mes} vagas={vagasMes} hoje={hoje} caminho="/portal/food-truck/agendar" diaSelecionado={dataSelecionada} minhasVisitas={minhasVisitas} />
      </div>

      <div className="ft-agenda-detalhes">
        {dataSelecionada && (
          <section className="ft-data-card" aria-labelledby="dia-food">
            <header className="ft-data-faixa">
              <svg {...ICONE} className="ft-data-icone"><rect x="3" y="4" width="18" height="17" rx="2" /><path d="M3 9h18M8 2v4M16 2v4" /></svg>
              <h2 id="dia-food"><span className="ft-data-dia">{titulo}</span></h2>
            </header>
            <div className="ft-data-corpo">
              <p className="ft-data-resumo"><span>Disponibilidade</span><strong>{livres} de {capacidade} vagas livres</strong></p>
              <BarraVagasFoodTruck
                limites={parametros.vagas}
                livres={vagasDoDiaSel}
                ocupadas={{ salgado: trucksDoDia.filter((t) => t.categoria === 'salgado').length, doce: trucksDoDia.filter((t) => t.categoria === 'doce').length, livre: trucksDoDia.filter((t) => t.categoria === 'livre').length }}
                reservas={reservas}
              />
              <div className="ft-vagas-grupos">
                {CATEGORIAS.map((c) => {
                  const ocupadas = trucksDoDia.filter((t) => t.categoria === c);
                  type Status = 'confirmada' | 'agendada' | 'cancelada' | 'fila';
                  type Linha = { nome: string; estado: 'ocupada' | 'reservada' | 'livre'; minha: boolean; status: Status | null; fornecedorId: string | null; temFoto: boolean; especialidade: string | null };
                  const convocados = filaDoDia[c].filter((f) => f.convocada);
                  const linhas: Linha[] = [
                    ...ocupadas.map((t): Linha => ({ nome: t.nome, estado: 'ocupada', minha: t.minha, status: t.estado === 'confirmada' ? 'confirmada' : t.estado === 'cancelada' ? 'cancelada' : 'agendada', fornecedorId: t.fornecedorId, temFoto: t.temFoto, especialidade: t.especialidade })),
                    ...Array.from({ length: reservas[c] }, (_, k): Linha => ({ nome: convocados[k]?.nome ?? 'Reservada pela fila de espera', estado: 'reservada', minha: false, status: 'fila', fornecedorId: null, temFoto: false, especialidade: null })),
                  ];
                  while (linhas.length < parametros.vagas[c]) linhas.push({ nome: 'Vaga disponível', estado: 'livre', minha: false, status: null, fornecedorId: null, temFoto: false, especialidade: null });
                  const emEspera: Linha[] = filaDoDia[c].filter((f) => !f.convocada).map((f) => ({ nome: f.nome, estado: 'reservada', minha: false, status: 'fila', fornecedorId: null, temFoto: false, especialidade: null }));
                  return (
                    <section className="ft-vagas-grupo" key={c} aria-labelledby={`grupo-${c}`}>
                      <h3 className="ft-vagas-grupo-titulo" id={`grupo-${c}`}>{NOME_GRUPO[c]} <span>{parametros.vagas[c]} {parametros.vagas[c] > 1 ? 'vagas' : 'vaga'}</span></h3>
                      <ul className="ft-vagas">
                        {[...linhas.slice(0, parametros.vagas[c]), ...emEspera].map((l, i) => (
                          <li key={i} className={`ft-vaga ft-vaga-${l.estado}`}>
                            {l.estado === 'livre' ? (
                              <span className="ft-vaga-avatar ft-vaga-avatar-vazio" aria-hidden="true">✓</span>
                            ) : l.fornecedorId && l.temFoto ? (
                              <img className="ft-vaga-avatar" src={`/portal/food-truck/foto/${l.fornecedorId}`} alt="" loading="lazy" />
                            ) : (
                              <span className="ft-vaga-avatar ft-vaga-avatar-vazio" aria-hidden="true">{iconeComida(l.especialidade, l.nome)}</span>
                            )}
                            <span className="ft-vaga-nome">{l.nome}</span>
                            {l.minha && <span className="ft-vaga-minha-indicacao" title="Minha visita" aria-label="Minha visita">✓</span>}
                            {l.status && <span className={`ft-vaga-status ft-vaga-status-${l.status}`}>{ROTULO_STATUS[l.status]}</span>}
                          </li>
                        ))}
                      </ul>
                    </section>
                  );
                })}
              </div>
              {bloqueioCadastro && !minhaVisita ? (
                <div className="ft-acao-dia">
                  <p className="perfis-aviso" role="status">{bloqueioCadastro}</p>
                  <a className="ft-agendar-minha" href="/portal/food-truck/ficha">{ficha.situacaoCadastro === 'correcao' ? 'Regularizar cadastro' : 'Ver meu cadastro'}</a>
                </div>
              ) : minhaVisita ? (
                <div className="ft-acao-dia ft-acao-visita">
                  <p className="ft-acao-estado"><svg {...ICONE}><circle cx="12" cy="12" r="9" /><path d="M8.5 12.5l2.5 2.5 4.5-5" /></svg>{minhaVisita.estado === 'confirmada' ? 'Minha visita confirmada' : 'Minha visita agendada'}</p>
                  {minhaVisita.id && podeConfirmarPresenca(minhaVisita.data, minhaVisita.estado, new Date(), parametros.horaLimite) && (
                    <form action={confirmarVisitaAcao}>
                      <input type="hidden" name="id" value={minhaVisita.id} />
                      <button className="ft-agendar-minha" type="submit">Confirmar presença</button>
                    </form>
                  )}
                  {minhaVisita.id && (
                    <AcaoConfirmada rotulo="Cancelar visita" secundario perigo titulo="Cancelar visita" confirmar="Confirmar cancelamento"
                      linhas={[['Data', dataBr], ['Horário', HORARIO_TEXTO], ['Categoria', ROTULO_CURTO[tipo]]]}
                      nota="A vaga ficará disponível para outros food trucks."
                      campos={{ id: minhaVisita.id }} acao={cancelarVisitaAcao} />
                  )}
                </div>
              ) : motivoLimite ? (
                <div className="ft-acao-dia">
                  <div className="perfis-aviso" role="status">
                    <strong>Conforme as regras do regulamento:</strong> {motivoLimite}
                  </div>
                  {situacaoDaFila?.minha?.estado === 'convocada' && (
                    <form action={recusarVagaAcao}>
                      <input type="hidden" name="data" value={dataSelecionada} />
                      <input type="hidden" name="fila" value={situacaoDaFila.minha.id} />
                      <button className="ft-agendar-minha ft-agendar-secundario" type="submit">Recusar vaga liberada</button>
                    </form>
                  )}
                  {situacaoDaFila?.minha?.estado === 'aguardando' && (
                    <form action={sairDaFilaAcao}>
                      <input type="hidden" name="data" value={dataSelecionada} />
                      <input type="hidden" name="fila" value={situacaoDaFila.minha.id} />
                      <button className="ft-agendar-minha ft-agendar-secundario" type="submit">Sair da fila de espera</button>
                    </form>
                  )}
                </div>
              ) : situacaoDaFila?.minha?.estado === 'convocada' ? (
                <div className="ft-fila">
                  <p className="ft-fila-faixa"><span>Vaga liberada · aguardando confirmação</span> · confirme até {situacaoDaFila.minha.prazo ?? 'o prazo'}</p>
                  <form action={confirmarVagaAcao}>
                    <input type="hidden" name="data" value={dataSelecionada} />
                    <input type="hidden" name="fila" value={situacaoDaFila.minha.id} />
                    <button className="ft-agendar-minha" type="submit">Confirmar vaga liberada</button>
                  </form>
                  <form action={recusarVagaAcao}>
                    <input type="hidden" name="data" value={dataSelecionada} />
                    <input type="hidden" name="fila" value={situacaoDaFila.minha.id} />
                    <button className="ft-agendar-minha ft-agendar-secundario" type="submit">Recusar vaga</button>
                  </form>
                </div>
              ) : livresCategoria > 0 ? (
                <div className="ft-acao-dia ft-acao-par">
                  <form action={agendarAcao} id="form-agendar" className="ft-ciente-form">
                    <input type="hidden" name="data" value={dataSelecionada} />
                    <label className="ft-ciente">
                      <input type="checkbox" name="cienteRegras" required />
                      <span>Estou ciente das <a href="/portal/regulamento/food_truck?modo=visualizar" target="_blank" rel="noopener">regras e políticas para agendamento de visitas</a>.</span>
                    </label>
                  </form>
                  <button className="ft-btn-par ft-btn-confirmar" type="submit" form="form-agendar">Confirmar agendamento</button>
                  <a className="ft-btn-par ft-btn-cancelar" href={`/portal/food-truck/agendar?mes=${ano}-${String(mes).padStart(2, '0')}&data=`}>Cancelar</a>
                </div>
              ) : situacaoDaFila ? (
                <div className="ft-fila">
                  {situacaoDaFila.minha ? (
                    <>
                      <p className="ft-fila-faixa"><span>Você está na fila de espera</span> · {situacaoDaFila.minha.posicao}ª posição para {NOME_GRUPO[tipo].toLowerCase()}</p>
                      <form action={sairDaFilaAcao}>
                        <input type="hidden" name="data" value={dataSelecionada} />
                        <input type="hidden" name="fila" value={situacaoDaFila.minha.id} />
                        <button className="ft-agendar-minha ft-agendar-secundario" type="submit">Sair da fila de espera</button>
                      </form>
                    </>
                  ) : (
                    <>
                      <p className="ft-fila-faixa"><span>Categoria lotada</span> · {situacaoDaFila.aguardando} {situacaoDaFila.aguardando === 1 ? 'food truck aguardando' : 'food trucks aguardando'}</p>
                      <AcaoConfirmada rotulo="Entrar na fila de espera" titulo="Entrar na fila de espera" confirmar="Entrar na fila"
                        linhas={[['Data pretendida', dataBr], ['Categoria', ROTULO_CURTO[tipo]]]}
                        nota="Se uma vaga da sua categoria for liberada, você será chamado pela ordem de chegada e terá um prazo para confirmar. Enquanto estiver só na fila, sua visita não aparece na agenda."
                        campos={{ data: dataSelecionada }} acao={entrarFilaAcao} />
                    </>
                  )}
                </div>
              ) : (
                <button type="button" className="ft-agendar-minha" disabled>Agendamento indisponível</button>
              )}
            </div>
          </section>
        )}
        {!dataSelecionada && (
          <p className="ft-dica">Toque em um dia do calendário. Depois confirme o agendamento ou cancele para escolher outra data.</p>
        )}
      </div>
    </div>
  );
}
