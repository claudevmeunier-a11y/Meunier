import { notFound } from 'next/navigation';
import { sessaoBase } from '@/src/site/sessao';
import { comOrganizacao } from '@/src/nucleo/db';
import { exigir } from '@/src/autorizacao/permissoes';
import { ErroAutorizacao } from '@/src/nucleo/erros';
import { obterPool } from '@/src/nucleo/pool';
import { agendaDoMes, vagasDoMes, LIMITE_DIARIO, type CategoriaFoodTruck } from '@/src/servicos/food_truck';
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
              <h2 id="dia-food">{titulo} | 18h às 22h</h2>
            </header>
            <div className="ft-data-corpo">
              <p className="ft-data-resumo">Disponibilidade — <strong>{livres} de {capacidade} vagas livres</strong></p>
              <div className="ft-barra" role="img" aria-label="Vagas livres e ocupadas por categoria">
                {CATEGORIAS.map((c) => (
                  <div className={`ft-barra-grupo ft-barra-grupo-${c}`} key={c}>
                    <span className="ft-barra-rotulo">{NOME_GRUPO[c]}</span>
                    <div className="ft-barra-segmentos">
                      {Array.from({ length: LIMITE_DIARIO[c] }, (_, i) => (
                        <span key={i} className={i < (vagasDoDiaSel?.[c] ?? 0) ? 'ft-segmento ft-segmento-livre' : 'ft-segmento ft-segmento-ocupado'} />
                      ))}
                    </div>
                    <span className="ft-barra-livres">{vagasDoDiaSel?.[c] ?? 0} de {LIMITE_DIARIO[c]} livres</span>
                  </div>
                ))}
              </div>
              <div className="ft-vagas-grupos">
                {CATEGORIAS.map((c) => {
                  const ocupadas = trucksDoDia.filter((t) => t.categoria === c);
                  const livresCat = vagasDoDiaSel?.[c] ?? 0;
                  const linhas = [
                    ...ocupadas.map((t) => ({ nome: t.nome, situacao: t.minha ? 'Minha visita' : 'Agendado', livre: false, chave: `o-${t.nome}` })),
                    ...Array.from({ length: livresCat }, (_, i) => ({ nome: 'Vaga disponível', situacao: 'Livre', livre: true, chave: `l-${i}` })),
                  ];
                  return (
                    <section className={`ft-vagas-grupo ft-vagas-grupo-${c}`} key={c} aria-label={NOME_GRUPO[c]}>
                      <h3 className="ft-vagas-grupo-titulo">{NOME_GRUPO[c]} <span>{LIMITE_DIARIO[c]} {LIMITE_DIARIO[c] > 1 ? 'vagas' : 'vaga'}</span></h3>
                      <ul className="ft-vagas">
                        {linhas.map((l, i) => (
                          <li key={l.chave} className={l.livre ? 'ft-vaga ft-vaga-livre' : 'ft-vaga'}>
                            <span className="ft-vaga-categoria">{NOME_GRUPO[c]}{LIMITE_DIARIO[c] > 1 ? ` ${String(i + 1).padStart(2, '0')}` : ''}</span>
                            <span className="ft-vaga-nome">{l.nome}</span>
                            <span className="ft-vaga-situacao">{l.situacao}</span>
                          </li>
                        ))}
                      </ul>
                    </section>
                  );
                })}
              </div>
              {situacaoDaFila?.minha?.estado === 'convocada' && (
                <div className="ft-fila">
                  <p className="ft-fila-faixa"><span>Vaga liberada · aguardando confirmação</span> · confirme até {situacaoDaFila.minha.prazo ?? 'o prazo'}</p>
                  <form action={confirmarVagaAcao}>
                    <input type="hidden" name="data" value={dataSelecionada} />
                    <input type="hidden" name="fila" value={situacaoDaFila.minha.id} />
                    <button className="ft-agendar-minha" type="submit">Confirmar visita</button>
                  </form>
                  <form action={recusarVagaAcao}>
                    <input type="hidden" name="data" value={dataSelecionada} />
                    <input type="hidden" name="fila" value={situacaoDaFila.minha.id} />
                    <button className="ft-agendar-minha ft-agendar-secundario" type="submit">Recusar vaga</button>
                  </form>
                </div>
              )}
              {situacaoDaFila?.minha?.estado !== 'convocada' && livresCategoria > 0 && (
                <form action={agendarAcao}>
                  <input type="hidden" name="data" value={dataSelecionada} />
                  <button className="ft-agendar-minha" type="submit">Agendar minha visita</button>
                </form>
              )}
              {situacaoDaFila?.minha?.estado !== 'convocada' && livresCategoria === 0 && situacaoDaFila && (
                <div className="ft-fila">
                  {situacaoDaFila.minha ? (
                    <>
                      <p className="ft-fila-faixa"><span>Fila de espera</span> · Você está na {situacaoDaFila.minha.posicao}ª posição</p>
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
              )}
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
