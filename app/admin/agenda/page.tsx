import Link from 'next/link';
import './agenda-oficial.css';
import { ImagemAgenda } from './imagem-agenda';
import { exigirAdministracao } from '@/src/site/sessao';
import { comOrganizacao } from '@/src/nucleo/db';
import { obterPool } from '@/src/nucleo/pool';
import { permissoesEfetivas } from '@/src/autorizacao/permissoes';
import { listarAgenda, type ItemAgenda } from '@/src/painel/agenda';
import { podeConsultarAgendaInterna } from '@/src/painel/agenda-acesso';
import { CALENDARIOS, TIPOS_EVENTO, type Calendario } from '@/src/servicos/eventos_associacao';
import { dataCurta, dataPorExtenso, dataValida, gradeDoMes, hojeSaoPaulo, mesPorExtenso, semanaDe, somarDias, somarMeses } from '@/src/painel/datas';
import { alterarImagemEventoAcao, cancelarCompromissoAcao, criarCompromissoAcao, editarCompromissoAcao } from './acoes';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Agenda Oficial · Administração · Golden Park Ecolazer Residence' };

type Modo = 'dia' | 'semana' | 'mes' | 'lista';
const MODOS: Record<Modo, string> = { dia: 'Dia', semana: 'Semana', mes: 'Mês', lista: 'Lista' };
const DIAS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const HORAS = Array.from({ length: 18 }, (_, i) => String(i + 6).padStart(2, '0')); // 06h às 23h

type Busca = { visibilidade?: string; modo?: string; data?: string; cal?: string; evento?: string; novo?: string; ok?: string; erro?: string };

function periodo(modo: Modo, data: string): { de: string; ate: string; titulo: string; anterior: string; proximo: string } {
  if (modo === 'dia') return { de: data, ate: data, titulo: dataPorExtenso(data), anterior: somarDias(data, -1), proximo: somarDias(data, 1) };
  if (modo === 'mes') {
    const g = gradeDoMes(data);
    const t = mesPorExtenso(data);
    return { de: g[0]!, ate: g[41]!, titulo: t.charAt(0).toUpperCase() + t.slice(1), anterior: somarMeses(data, -1), proximo: somarMeses(data, 1) };
  }
  if (modo === 'lista') return { de: data, ate: somarDias(data, 29), titulo: `De ${dataCurta(data)} a ${dataCurta(somarDias(data, 29))}`, anterior: somarDias(data, -30), proximo: somarDias(data, 30) };
  const s = semanaDe(data);
  return { de: s[0]!, ate: s[6]!, titulo: `Semana de ${dataCurta(s[0]!)} a ${dataCurta(s[6]!)}`, anterior: somarDias(data, -7), proximo: somarDias(data, 7) };
}

export default async function Pagina({ searchParams }: { searchParams: Promise<Busca> }) {
  const { ctx } = await exigirAdministracao();
  const b = await searchParams;
  const permissoes = await comOrganizacao(obterPool(), ctx.organizacaoId, (c) => permissoesEfetivas(c, ctx));
  if (!podeConsultarAgendaInterna(permissoes)) {
    return <><p className="perfis-aviso perfis-aviso-erro" role="alert">Sua conta não tem permissão para ver a agenda.</p></>;
  }
  const hoje = hojeSaoPaulo();
  const modo: Modo = b.modo && Object.hasOwn(MODOS, b.modo) ? (b.modo as Modo) : 'mes';
  const data = dataValida(b.data) ?? hoje;
  const cal = b.cal && Object.hasOwn(CALENDARIOS, b.cal) ? (b.cal as Calendario) : undefined;
  const p = periodo(modo, data);
  let agenda: Awaited<ReturnType<typeof listarAgenda>> | null = null;
  try { agenda = await listarAgenda(obterPool(), ctx, p.de, p.ate, cal); } catch { /* aviso abaixo */ }
  const visibilidade = ['interno','publico'].includes(b.visibilidade || '') ? b.visibilidade : undefined;
  const itens = (agenda?.itens ?? []).filter(i => !visibilidade || (i.visibilidade ?? (i.origem==='food_truck'?'publico':'interno'))===visibilidade);
  const doDia = (d: string) => itens.filter((i) => i.data === d);
  const selecionado = b.evento ? itens.find((i) => i.id === b.evento) ?? null : null;
  const link = (extra: Partial<Busca>) => {
    const q = new URLSearchParams(Object.entries({ modo, data, cal, visibilidade, ...extra }).filter(([, v]) => v) as [string, string][]);
    return `/admin/agenda?${q}`;
  };
  const horario = (i: ItemAgenda) => i.horaInicio ? `${i.horaInicio}${i.horaFim ? `–${i.horaFim}` : ''}` : 'Dia todo';
  const tituloItem = (i: ItemAgenda) => i.nomeExibicao ?? i.titulo;
  const Item = ({ i }: { i: ItemAgenda }) => (
    <Link href={link({ evento: i.id })} className={`agenda-item agenda-cal-${i.calendario} agenda-item-imagem`} style={i.cor ? { borderLeftColor: i.cor, background: `${i.cor}26` } : undefined} aria-current={selecionado?.id === i.id ? 'true' : undefined}>
      <ImagemAgenda src={i.imagemUrl} titulo={tituloItem(i)} calendario={i.calendario} />
      <span className="agenda-item-texto"><time>{horario(i)}</time><span>{tituloItem(i)}</span></span>
    </Link>
  );
  const faixa = (titulo: string) => <header className="painel-faixa agenda-oficial-faixa"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg><h2>{titulo}</h2></header>;
  const diasDoMes = gradeDoMes(data).filter(d => d.slice(0, 7) === data.slice(0, 7));
  const primeiraColuna = new Date(`${diasDoMes[0]}T12:00:00Z`).getUTCDay() + 1;

  return (
    <>
      <div className="painel-topo">
        <div>
          <h1 className="painel-titulo">Agenda Oficial</h1>
          <p className="painel-data">{p.titulo}</p>
        </div>
        {(permissoes.has('cadastro.gerenciar') || permissoes.has('sistema.configurar')) && <Link href="/admin/agenda/avaliacoes" className="botao">Avaliações</Link>}
        {agenda?.podeCriar && <Link href={link({ novo: '1' })} className="botao agenda-novo">＋ Novo compromisso</Link>}
      </div>
      {b.ok && <p className="perfis-aviso" role="status">{b.ok}</p>}
      {b.erro && <p className="perfis-aviso perfis-aviso-erro" role="alert">{b.erro}</p>}

      <div className="agenda-controles">
        <nav className="agenda-navegar" aria-label="Período">
          <Link href={link({ data: hoje })}>Hoje</Link>
          <Link href={link({ data: p.anterior })} aria-label="Período anterior">‹</Link>
          <Link href={link({ data: p.proximo })} aria-label="Próximo período">›</Link>
        </nav>
        <nav className="lista-filtros" aria-label="Modo de visualização">
          {(Object.keys(MODOS) as Modo[]).map((m) => <Link key={m} href={link({ modo: m })} aria-current={m === modo ? 'page' : undefined}>{MODOS[m]}</Link>)}
        </nav>
        <form className="lista-busca" action="/admin/agenda">
          <input type="hidden" name="modo" value={modo} />
          <label htmlFor="ag-data">Data</label>
          <input id="ag-data" type="date" name="data" defaultValue={data} />
          <label htmlFor="ag-visibilidade">Visibilidade</label><select id="ag-visibilidade" name="visibilidade" defaultValue={visibilidade ?? ''}><option value="">Todas</option><option value="publico">Pública</option><option value="interno">Interna</option></select>
          <label htmlFor="ag-cal">Agenda</label>
          <select id="ag-cal" name="cal" defaultValue={cal ?? ''}>
            <option value="">Todas</option>
            {(Object.keys(CALENDARIOS) as Calendario[]).map((c) => <option key={c} value={c}>{CALENDARIOS[c]}</option>)}
          </select>
          <button type="submit" className="botao">Ir</button>
        </form>
      </div>

      {!agenda && <p className="perfis-aviso perfis-aviso-erro" role="alert">Não foi possível carregar a agenda.</p>}

      <div className={selecionado || b.novo ? 'agenda-layout com-painel' : 'agenda-layout'}>
        <section className={modo === 'mes' ? 'agenda-oficial-mes' : 'painel-cartao agenda-vista agenda-oficial-outros'} aria-label={`Agenda: ${MODOS[modo]}`}>
          {modo === 'dia' && (
            <div className="agenda-dia">
              {doDia(data).filter((i) => !i.horaInicio).length > 0 && (
                <div className="agenda-dia-todo"><strong>Dia todo</strong>{doDia(data).filter((i) => !i.horaInicio).map((i) => <Item key={i.id} i={i} />)}</div>
              )}
              {HORAS.map((h) => (
                <div key={h} className="agenda-hora">
                  <span className="agenda-hora-rotulo">{h}:00</span>
                  <div>{doDia(data).filter((i) => i.horaInicio?.slice(0, 2) === h).map((i) => <Item key={i.id} i={i} />)}</div>
                </div>
              ))}
              {doDia(data).some((i) => i.horaInicio && i.horaInicio < '06:00') && (
                <div className="agenda-hora"><span className="agenda-hora-rotulo">Madrugada</span><div>{doDia(data).filter((i) => i.horaInicio && i.horaInicio < '06:00').map((i) => <Item key={i.id} i={i} />)}</div></div>
              )}
            </div>
          )}

          {modo === 'semana' && (
            <div className="agenda-semana">
              {semanaDe(data).map((d, k) => (
                <div key={d} className={`agenda-coluna${d === hoje ? ' is-hoje' : ''}`}>
                  <Link href={link({ modo: 'dia', data: d })} className="agenda-coluna-titulo"><span>{DIAS[k]}</span><strong>{Number(d.slice(8))}</strong></Link>
                  {doDia(d).length === 0 ? <p className="agenda-vazio">—</p> : doDia(d).map((i) => <Item key={i.id} i={i} />)}
                </div>
              ))}
            </div>
          )}

          {modo === 'mes' && (
            <>
              <section className="painel-cartao agenda-oficial-calendario">
                {faixa('Agenda')}
                <div className="agenda-oficial-mes-corpo">
                  <div className="agenda-oficial-mes-nav">
                    <Link href={link({ data: p.anterior })} aria-label="Mês anterior">‹</Link>
                    <strong>{p.titulo}</strong>
                    <Link href={link({ data: p.proximo })} aria-label="Próximo mês">›</Link>
                  </div>
                  <div className="agenda-oficial-grade">
                    {DIAS.map((dia) => <span key={dia} className="agenda-oficial-dia-semana">{dia}</span>)}
                    {diasDoMes.map((d, k) => {
                      const eventos = doDia(d);
                      const contagem = (Object.keys(CALENDARIOS) as Calendario[]).map(c => ({ c, n: eventos.filter(i => i.calendario === c).length })).filter(x => x.n);
                      return (
                        <Link href={link({ data: d })} key={d} className={`agenda-oficial-dia${d === data ? ' selecionado' : ''}${d === hoje ? ' hoje' : ''}`} style={k === 0 ? { gridColumnStart: primeiraColuna } : undefined}
                          aria-current={d === data ? 'date' : undefined} aria-label={`${dataPorExtenso(d)}, ${eventos.length} eventos`}>
                          <strong>{Number(d.slice(8))}</strong>
                          <span className="agenda-oficial-bolinhas">{contagem.map(({ c, n }) => <span key={c} className="agenda-oficial-grupo" title={`${CALENDARIOS[c]}: ${n}`}><i className={`agenda-oficial-bolinha bolinha-${c}`} />{n > 1 && <small>{n}</small>}</span>)}</span>
                        </Link>
                      );
                    })}
                  </div>
                  <div className="agenda-oficial-legenda">
                    {(Object.keys(CALENDARIOS) as Calendario[]).map(c => <span key={c}><i className={`agenda-oficial-bolinha bolinha-${c}`} />{CALENDARIOS[c]}</span>)}
                  </div>
                </div>
              </section>
              <section className="painel-cartao agenda-oficial-eventos">
                {faixa(dataPorExtenso(data))}
                <div className="agenda-oficial-eventos-corpo">
                  {doDia(data).length === 0 ? <p className="perfis-vazio">Nenhum evento cadastrado nesta data.</p> :
                    <div className="agenda-oficial-tabela-scroll"><table className="agenda-oficial-tabela">
                      <thead><tr><th scope="col">Horário</th><th scope="col">Evento</th><th scope="col">Agenda</th></tr></thead>
                      <tbody>{doDia(data).map(i => <tr key={i.id}>
                        <td>{horario(i)}</td>
                        <td><Link className="agenda-oficial-evento-link" href={link({ evento: i.id })}><ImagemAgenda src={i.imagemUrl} titulo={tituloItem(i)} calendario={i.calendario} /><span>{tituloItem(i)}{i.local && <small>{i.local}</small>}</span></Link></td>
                        <td><span className="agenda-oficial-categoria"><i className={`agenda-oficial-bolinha bolinha-${i.calendario}`} />{CALENDARIOS[i.calendario]}</span></td>
                      </tr>)}</tbody>
                    </table></div>}
                </div>
              </section>
            </>
          )}

          {modo === 'lista' && (
            itens.length === 0 ? <p className="perfis-vazio">Nenhum compromisso no período.</p> : (
              <div className="agenda-lista">
                {[...new Set(itens.map((i) => i.data))].map((d) => (
                  <div key={d}>
                    <h3>{dataPorExtenso(d)}</h3>
                    {doDia(d).map((i) => <Item key={i.id} i={i} />)}
                  </div>
                ))}
              </div>
            )
          )}
          {modo !== 'mes' && <p className="agenda-legenda">
            {(Object.keys(CALENDARIOS) as Calendario[]).map((c) => <span key={c} className={`agenda-cal-${c}`}>{CALENDARIOS[c]}</span>)}
          </p>}
        </section>

        {(selecionado || b.novo) && (
          <aside className="painel-cartao agenda-painel" aria-label={selecionado ? 'Detalhes do compromisso' : 'Novo compromisso'}>
            <header className="painel-faixa">
              <h2>{selecionado ? 'Compromisso' : 'Novo compromisso'}</h2>
              <Link href={link({})} className="painel-faixa-acao" aria-label="Fechar">✕</Link>
            </header>
            {selecionado && (
              <dl className="processo-dados">
                <div><dt>Evento</dt><dd className="agenda-oficial-evento-link"><ImagemAgenda src={selecionado.imagemUrl} titulo={tituloItem(selecionado)} calendario={selecionado.calendario} /><span>{tituloItem(selecionado)}</span></dd></div>
                <div><dt>Data</dt><dd>{dataCurta(selecionado.data)}</dd></div>
                <div><dt>Horário</dt><dd>{selecionado.horaInicio ? `${selecionado.horaInicio}${selecionado.horaFim ? ` às ${selecionado.horaFim}` : ''}` : 'Dia todo'}</dd></div>
                <div><dt>Agenda</dt><dd>{CALENDARIOS[selecionado.calendario]}</dd></div>
                <div><dt>Visibilidade</dt><dd>{(selecionado.visibilidade ?? (selecionado.origem==='food_truck'?'publico':'interno'))==='publico'?'Pública':'Interna'}</dd></div>
                {selecionado.tipo && <div><dt>Categoria</dt><dd>{TIPOS_EVENTO[selecionado.tipo]}</dd></div>}
                {selecionado.local && <div><dt>Local</dt><dd>{selecionado.local}</dd></div>}
                {selecionado.responsavel && <div><dt>Responsável</dt><dd>{selecionado.responsavel}</dd></div>}
                {selecionado.descricao && <div><dt>Descrição</dt><dd>{selecionado.descricao}</dd></div>}
              </dl>
            )}
            {selecionado && !selecionado.editavel && (
              <p className="perfis-conteudo"><small>{selecionado.origem === 'food_truck' ? 'Visita gerida no módulo Food Truck.' : selecionado.origem === 'google' ? 'Lançado direto no Google Agenda. Para alterar, edite lá.' : selecionado.calendario === 'restaurante' ? 'Evento gerido pelo Restaurante.' : 'Sua conta só consulta este compromisso.'}</small></p>
            )}
            {(b.novo || selecionado?.editavel) && agenda && (
              <form action={selecionado ? editarCompromissoAcao : criarCompromissoAcao} className="perfis-conteudo processo-form">
                <input type="hidden" name="modo" value={modo} />
                {selecionado && <input type="hidden" name="id" value={selecionado.id} />}
                <label htmlFor="c-titulo">Título *</label>
                <input id="c-titulo" name="titulo" required maxLength={200} defaultValue={selecionado?.titulo ?? ''} />
                <label htmlFor="c-tipo">Categoria *</label>
                <select id="c-tipo" name="tipo" required defaultValue={selecionado?.tipo ?? 'outro'}>
                  {Object.entries(TIPOS_EVENTO).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
                {!selecionado && agenda.calendariosGravaveis.length > 1 && (
                  <>
                    <label htmlFor="c-cal">Agenda</label>
                    <select id="c-cal" name="calendario">{agenda.calendariosGravaveis.map((c) => <option key={c} value={c}>{CALENDARIOS[c]}</option>)}</select>
                  </>
                )}
                <label htmlFor="c-visibilidade">Visibilidade *</label>
                <select id="c-visibilidade" name="visibilidade" defaultValue={selecionado?.visibilidade ?? 'interno'} required><option value="interno">Interna — somente Administração</option><option value="publico">Pública — Agenda Oficial</option></select>
                <label htmlFor="c-data">Data *</label>
                <input id="c-data" type="date" name="data" required defaultValue={selecionado?.data ?? data} />
                <div className="agenda-horarios">
                  <label>Início <input type="time" name="horaInicio" defaultValue={selecionado?.horaInicio ?? ''} /></label>
                  <label>Término <input type="time" name="horaFim" defaultValue={selecionado?.horaFim ?? ''} /></label>
                </div>
                <small>Sem horário, o compromisso aparece como “dia todo”.</small>
                <label htmlFor="c-local">Local</label>
                <input id="c-local" name="local" maxLength={200} defaultValue={selecionado?.local ?? ''} />
                <label htmlFor="c-resp">Responsável</label>
                <input id="c-resp" name="responsavel" maxLength={120} defaultValue={selecionado?.responsavel ?? ''} />
                <label htmlFor="c-desc">Descrição</label>
                <textarea id="c-desc" name="descricao" maxLength={1000} rows={3} defaultValue={selecionado?.descricao ?? ''} />
                <label htmlFor="c-imagem">Imagem do evento (opcional, até 2 MB)</label>
                <input id="c-imagem" type="file" name="imagem" accept="image/jpeg,image/png,image/webp" />
                {selecionado?.imagemUrl && <label><input name="removerImagem" type="checkbox" /> Remover imagem atual</label>}
                <button type="submit" className="botao">{selecionado ? 'Salvar alterações' : 'Criar compromisso'}</button>
              </form>
            )}
            {selecionado?.podeEditarImagem && !selecionado.editavel && (
              <form action={alterarImagemEventoAcao} className="perfis-conteudo processo-form">
                <input type="hidden" name="modo" value={modo} /><input type="hidden" name="data" value={selecionado.data} /><input type="hidden" name="id" value={selecionado.id} />
                <label htmlFor="imagem-evento">Imagem do evento (até 2 MB)</label>
                <input id="imagem-evento" type="file" name="imagem" accept="image/jpeg,image/png,image/webp" />
                {selecionado.imagemUrl && <label><input name="removerImagem" type="checkbox" /> Remover imagem atual</label>}
                <button className="botao" type="submit">Salvar imagem</button>
              </form>
            )}
            {selecionado?.editavel && (
              <form action={cancelarCompromissoAcao} className="perfis-conteudo processo-form">
                <input type="hidden" name="modo" value={modo} />
                <input type="hidden" name="data" value={selecionado.data} />
                <input type="hidden" name="id" value={selecionado.id} />
                <label htmlFor="c-motivo">Motivo do cancelamento *</label>
                <input id="c-motivo" name="motivo" required minLength={3} maxLength={500} />
                <button type="submit" className="botao botao-perigo">Cancelar compromisso</button>
              </form>
            )}
          </aside>
        )}
      </div>
    </>
  );
}
