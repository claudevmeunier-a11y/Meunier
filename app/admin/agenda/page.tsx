import Link from 'next/link';
import { exigirAdministracao } from '@/src/site/sessao';
import { comOrganizacao } from '@/src/nucleo/db';
import { obterPool } from '@/src/nucleo/pool';
import { permissoesEfetivas } from '@/src/autorizacao/permissoes';
import { listarAgenda, type ItemAgenda } from '@/src/painel/agenda';
import { CALENDARIOS, TIPOS_EVENTO, type Calendario } from '@/src/servicos/eventos_associacao';
import { dataCurta, dataPorExtenso, dataValida, gradeDoMes, hojeSaoPaulo, mesPorExtenso, semanaDe, somarDias, somarMeses } from '@/src/painel/datas';
import { cancelarCompromissoAcao, criarCompromissoAcao, editarCompromissoAcao } from './acoes';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Agenda · Administração · Golden Park Ecolazer Residence' };

type Modo = 'dia' | 'semana' | 'mes' | 'lista';
const MODOS: Record<Modo, string> = { dia: 'Dia', semana: 'Semana', mes: 'Mês', lista: 'Lista' };
const DIAS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const HORAS = Array.from({ length: 18 }, (_, i) => String(i + 6).padStart(2, '0')); // 06h às 23h

type Busca = { modo?: string; data?: string; cal?: string; evento?: string; novo?: string; ok?: string; erro?: string };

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
  if (!permissoes.has('agenda.ver')) {
    return <><p className="perfis-aviso perfis-aviso-erro" role="alert">Sua conta não tem permissão para ver a agenda.</p></>;
  }
  const hoje = hojeSaoPaulo();
  const modo: Modo = b.modo && Object.hasOwn(MODOS, b.modo) ? (b.modo as Modo) : 'semana';
  const data = dataValida(b.data) ?? hoje;
  const cal = b.cal && Object.hasOwn(CALENDARIOS, b.cal) ? (b.cal as Calendario) : undefined;
  const p = periodo(modo, data);
  let agenda: Awaited<ReturnType<typeof listarAgenda>> | null = null;
  try { agenda = await listarAgenda(obterPool(), ctx, p.de, p.ate, cal); } catch { /* aviso abaixo */ }
  const itens = agenda?.itens ?? [];
  const doDia = (d: string) => itens.filter((i) => i.data === d);
  const selecionado = b.evento ? itens.find((i) => i.id === b.evento) ?? null : null;
  const link = (extra: Partial<Busca>) => {
    const q = new URLSearchParams(Object.entries({ modo, data, cal, ...extra }).filter(([, v]) => v) as [string, string][]);
    return `/admin/agenda?${q}`;
  };
  const Item = ({ i }: { i: ItemAgenda }) => (
    <Link href={link({ evento: i.id })} className={`agenda-item agenda-cal-${i.calendario}`} style={i.cor ? { borderLeftColor: i.cor, background: `${i.cor}26` } : undefined} aria-current={selecionado?.id === i.id ? 'true' : undefined}>
      <time>{i.horaInicio ? `${i.horaInicio}${i.horaFim ? `–${i.horaFim}` : ''}` : 'Dia todo'}</time>
      <span>{i.titulo}</span>
    </Link>
  );

  return (
    <>
      <div className="painel-topo">
        <div>
          <h1 className="painel-titulo">Agenda</h1>
          <p className="painel-data">{p.titulo}</p>
        </div>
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
        <section className="painel-cartao agenda-vista" aria-label={`Agenda: ${MODOS[modo]}`}>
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
            <div className="agenda-mes">
              {DIAS.map((d) => <span key={d} className="agenda-mes-cab">{d}</span>)}
              {gradeDoMes(data).map((d) => {
                const doD = doDia(d);
                return (
                  <div key={d} className={`agenda-mes-dia${d.slice(0, 7) !== data.slice(0, 7) ? ' is-fora' : ''}${d === hoje ? ' is-hoje' : ''}`}>
                    <Link href={link({ modo: 'dia', data: d })} className="agenda-mes-num" aria-label={dataPorExtenso(d)}>{Number(d.slice(8))}</Link>
                    {doD.slice(0, 3).map((i) => <Item key={i.id} i={i} />)}
                    {doD.length > 3 && <Link href={link({ modo: 'dia', data: d })} className="agenda-mais">+{doD.length - 3} mais</Link>}
                  </div>
                );
              })}
            </div>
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
          <p className="agenda-legenda">
            {(Object.keys(CALENDARIOS) as Calendario[]).map((c) => <span key={c} className={`agenda-cal-${c}`}>{CALENDARIOS[c]}</span>)}
          </p>
        </section>

        {(selecionado || b.novo) && (
          <aside className="painel-cartao agenda-painel" aria-label={selecionado ? 'Detalhes do compromisso' : 'Novo compromisso'}>
            <header className="painel-faixa">
              <h2>{selecionado ? 'Compromisso' : 'Novo compromisso'}</h2>
              <Link href={link({})} className="painel-faixa-acao" aria-label="Fechar">✕</Link>
            </header>
            {selecionado && (
              <dl className="processo-dados">
                <div><dt>Título</dt><dd>{selecionado.titulo}</dd></div>
                <div><dt>Data</dt><dd>{dataCurta(selecionado.data)}</dd></div>
                <div><dt>Horário</dt><dd>{selecionado.horaInicio ? `${selecionado.horaInicio}${selecionado.horaFim ? ` às ${selecionado.horaFim}` : ''}` : 'Dia todo'}</dd></div>
                <div><dt>Agenda</dt><dd>{CALENDARIOS[selecionado.calendario]}</dd></div>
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
                <button type="submit" className="botao">{selecionado ? 'Salvar alterações' : 'Criar compromisso'}</button>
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
