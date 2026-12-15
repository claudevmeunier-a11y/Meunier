import { notFound } from 'next/navigation';
import { sessaoBase } from '@/src/site/sessao';
import { comOrganizacao } from '@/src/nucleo/db';
import { exigir } from '@/src/autorizacao/permissoes';
import { ErroAutorizacao } from '@/src/nucleo/erros';
import { obterPool } from '@/src/nucleo/pool';
import { agendaDoMes, reservasDaFilaNoDia, vagasDoMes, LIMITE_DIARIO, type CategoriaFoodTruck } from '@/src/servicos/food_truck';
import { lerFicha } from '@/src/servicos/food_truck_ficha';
import { situacaoFila } from '@/src/servicos/food_truck_fila';
import { agendarAcao, confirmarVagaAcao, entrarFilaAcao, recusarVagaAcao, sairDaFilaAcao } from '../acoes';
import { CalendarioVagas } from '../calendario-vagas';
import { ICONE, ROTULO } from '../componentes';

const CATEGORIAS: CategoriaFoodTruck[] = ['salgado', 'doce', 'livre'];
const NOME_GRUPO: Record<CategoriaFoodTruck, string> = { salgado: 'Salgados', doce: 'Doce', livre: 'Livre' };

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
        <h1 className="ft-titulo-compacto">Agendar visita</h1>
        <p role="alert" className="perfis-aviso perfis-aviso-erro">Finalize o cadastro do seu Food Truck para agendar visitas.</p>
        <p><a className="ft-agendar-minha" href="/portal/food-truck/ficha">Completar cadastro</a></p>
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
  const tituloBruto = dataSelecionada
    ? new Date(`${dataSelecionada}T00:00:00Z`).toLocaleDateString('pt-BR', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long' })
    : null;
  const titulo = tituloBruto ? tituloBruto.charAt(0).toUpperCase() + tituloBruto.slice(1) : null;
  const reservas = dataSelecionada ? await reservasDaFilaNoDia(pool, sessao.ctx.organizacaoId, dataSelecionada) : { salgado: 0, doce: 0, livre: 0 };
  const minhaVisitaNoDia = trucksDoDia.some((t) => t.minha);

  const livresCategoria = vagasDoDiaSel?.[tipo] ?? 0;
  const situacaoDaFila = dataSelecionada ? await situacaoFila(pool, sessao.ctx.organizacaoId, sessao.ctx.usuarioId, dataSelecionada, tipo) : null;
  const livres = CATEGORIAS.reduce((t, c) => t + (vagasDoDiaSel?.[c] ?? 0), 0);
  const capacidade = CATEGORIAS.reduce((t, c) => t + LIMITE_DIARIO[c], 0);

  return (
    <div className="ft-agenda-unica ft-campos">
      <header className="ft-agenda-topo">
        <a className="ft-voltar" href="/portal/food-truck" aria-label="Voltar para o Food Truck">
          <svg {...ICONE}><path d="M15 18l-6-6 6-6" /></svg>
        </a>
        <div>
          <h1 className="ft-titulo-compacto">Agendar visita</h1>
          <p className="ft-categoria"><svg {...ICONE}><rect x="2" y="8" width="13" height="9" rx="1" /><path d="M15 11h4l3 3v3h-7" /><circle cx="6" cy="18" r="1.5" /><circle cx="18" cy="18" r="1.5" /></svg><span>Categoria: <strong>{ROTULO[tipo]}</strong></span></p>
        </div>
      </header>
      {ok && <p role="status" className="perfis-aviso ft-aviso">{ok}</p>}
      {erro && <p role="alert" className="perfis-aviso perfis-aviso-erro ft-aviso">{erro}</p>}

      <div className="ft-agenda-calendario">
        <CalendarioVagas ano={ano} mes={mes} vagas={vagasMes} hoje={hoje} caminho="/portal/food-truck/agendar" diaSelecionado={dataSelecionada} />
      </div>

      <div className="ft-agenda-detalhes">
        {dataSelecionada && (
          <section className="ft-data-card" aria-labelledby="dia-food">
            <header className="ft-data-faixa">
              <svg {...ICONE} className="ft-data-icone"><rect x="3" y="4" width="18" height="17" rx="2" /><path d="M3 9h18M8 2v4M16 2v4" /></svg>
              <h2 id="dia-food"><span className="ft-data-dia">{titulo}</span><span className="ft-data-hora">18h às 22h</span></h2>
            </header>
            <div className="ft-data-corpo">
              <p className="ft-data-resumo"><span>Disponibilidade</span><strong>{livres} de {capacidade} vagas livres</strong></p>
              <div className="ft-barra-vagas" role="img" aria-label={`Vagas: ${CATEGORIAS.map((c) => `${NOME_GRUPO[c]} ${vagasDoDiaSel?.[c] ?? 0} de ${LIMITE_DIARIO[c]} livres`).join(', ')}`}>
                {CATEGORIAS.map((c) => <span key={`r-${c}`} className={`ft-bv-rotulo ft-bv-${c}`}>{NOME_GRUPO[c]}</span>)}
                {CATEGORIAS.map((c) => {
                  const ocupadas = trucksDoDia.filter((t) => t.categoria === c).length;
                  // Ordem de cada vaga: ocupadas, reservadas pela fila e livres (mesma conta do servidor).
                  const estados = Array.from({ length: LIMITE_DIARIO[c] }, (_, i) => (i < ocupadas ? 'ocupado' : i < ocupadas + reservas[c] ? 'reservado' : 'livre'));
                  return (
                    <span key={`s-${c}`} className={`ft-bv-segmentos ft-bv-${c}`}>
                      {estados.map((e, i) => <span key={i} className={`ft-segmento ft-segmento-${e === 'ocupado' ? 'ocupado' : e === 'reservado' ? 'reservado' : 'livre'}`} />)}
                    </span>
                  );
                })}
                {CATEGORIAS.map((c) => <span key={`l-${c}`} className={`ft-bv-livres ft-bv-${c}`}>{vagasDoDiaSel?.[c] ?? 0} de {LIMITE_DIARIO[c]} {LIMITE_DIARIO[c] > 1 ? 'livres' : 'livre'}</span>)}
              </div>
              <p className="ft-bv-legenda">
                <span><i className="ft-segmento ft-segmento-livre" />Disponível</span>
                <span><i className="ft-segmento ft-segmento-ocupado" />Ocupada</span>
                {CATEGORIAS.some((c) => reservas[c] > 0) && <span><i className="ft-segmento ft-segmento-reservado" />Reservada pela fila</span>}
              </p>
              <div className="ft-vagas-grupos">
                {CATEGORIAS.map((c) => {
                  const ocupadas = trucksDoDia.filter((t) => t.categoria === c);
                  type Linha = { nome: string; estado: 'ocupada' | 'reservada' | 'livre'; minha: boolean };
                  const linhas: Linha[] = [
                    ...ocupadas.map((t): Linha => ({ nome: t.nome, estado: 'ocupada', minha: t.minha })),
                    ...Array.from({ length: reservas[c] }, (): Linha => ({ nome: 'Reservada pela fila de espera', estado: 'reservada', minha: false })),
                  ];
                  while (linhas.length < LIMITE_DIARIO[c]) linhas.push({ nome: 'Disponível', estado: 'livre', minha: false });
                  return (
                    <section className="ft-vagas-grupo" key={c} aria-labelledby={`grupo-${c}`}>
                      <h3 className="ft-vagas-grupo-titulo" id={`grupo-${c}`}>{NOME_GRUPO[c]} <span>{LIMITE_DIARIO[c]} {LIMITE_DIARIO[c] > 1 ? 'vagas' : 'vaga'}</span></h3>
                      <ul className="ft-vagas">
                        {linhas.slice(0, LIMITE_DIARIO[c]).map((l, i) => (
                          <li key={i} className={`ft-vaga ft-vaga-${l.estado}`}>
                            <svg {...ICONE} className="ft-vaga-icone">{l.estado === 'livre' ? <><circle cx="12" cy="12" r="9" /><path d="M8.5 12.5l2.5 2.5 4.5-5" /></> : <><rect x="2" y="8" width="13" height="9" rx="1" /><path d="M15 11h4l3 3v3h-7" /><circle cx="6" cy="18" r="1.5" /><circle cx="18" cy="18" r="1.5" /></>}</svg>
                            {LIMITE_DIARIO[c] > 1 && <span className="ft-vaga-numero">Vaga {String(i + 1).padStart(2, '0')}</span>}
                            <span className="ft-vaga-nome">{l.nome}</span>
                            {l.minha && <span className="ft-vaga-situacao">Minha visita</span>}
                          </li>
                        ))}
                      </ul>
                    </section>
                  );
                })}
              </div>
              {minhaVisitaNoDia ? (
                <div className="ft-acao-dia">
                  <p className="perfis-aviso" role="status">Você já possui uma visita agendada nesta data.</p>
                  <a className="ft-agendar-minha" href="/portal/food-truck">Consultar meu agendamento</a>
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
                <form action={agendarAcao}>
                  <input type="hidden" name="data" value={dataSelecionada} />
                  <button className="ft-agendar-minha" type="submit">Agendar minha visita</button>
                </form>
              ) : situacaoDaFila ? (
                <div className="ft-fila">
                  {situacaoDaFila.minha ? (
                    <>
                      <p className="ft-fila-faixa"><span>Acompanhar fila de espera</span> · Você está na {situacaoDaFila.minha.posicao}ª posição para {NOME_GRUPO[tipo].toLowerCase()}</p>
                      <form action={sairDaFilaAcao}>
                        <input type="hidden" name="data" value={dataSelecionada} />
                        <input type="hidden" name="fila" value={situacaoDaFila.minha.id} />
                        <button className="ft-agendar-minha ft-agendar-secundario" type="submit">Sair da fila de espera</button>
                      </form>
                    </>
                  ) : (
                    <>
                      <p className="ft-fila-faixa"><span>Categoria lotada</span> · {situacaoDaFila.aguardando} {situacaoDaFila.aguardando === 1 ? 'food truck aguardando' : 'food trucks aguardando'}</p>
                      <form action={entrarFilaAcao}>
                        <input type="hidden" name="data" value={dataSelecionada} />
                        <button className="ft-agendar-minha" type="submit">Entrar na fila de espera</button>
                      </form>
                    </>
                  )}
                </div>
              ) : null}
            </div>
          </section>
        )}
        {!dataSelecionada && (
          <p className="ft-dica">Toque em um dia do calendário para ver as vagas e agendar sua visita.</p>
        )}
      </div>
    </div>
  );
}
