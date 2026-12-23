import Link from 'next/link';
import '@/app/admin/agenda/agenda-oficial.css';
import { ImagemAgenda } from '@/app/admin/agenda/imagem-agenda';
import type pg from 'pg';
import type { Contexto } from '@/src/autorizacao/permissoes';
import type { ItemAgenda } from '@/src/painel/agenda';
import { CALENDARIOS, TIPOS_EVENTO } from '@/src/servicos/eventos_associacao';
import { dataCurta, dataPorExtenso, gradeDoMes } from '@/src/painel/datas';
import { FORMAS_PAGAMENTO, fichaPublicaDaVisita } from '@/src/servicos/food_truck_ficha';
import { linkInstagram, linkSeguro, linkWhatsapp, MENSAGEM_WHATSAPP_PADRAO, telefoneFormatado } from '@/src/servicos/publicacao_agenda/links';

const DIAS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const hm = (h: string | null | undefined) => (h ?? '').slice(0, 5);
const horario = (i: ItemAgenda) => (i.horaInicio ? `${hm(i.horaInicio)}${i.horaFim ? `–${hm(i.horaFim)}` : ''}` : 'Dia todo');
const tituloItem = (i: ItemAgenda) => i.nomeExibicao ?? i.titulo;

const Faixa = ({ titulo, acao }: { titulo: string; acao?: React.ReactNode }) => (
  <header className="painel-faixa agenda-oficial-faixa">
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4" /></svg>
    <h2>{titulo}</h2>{acao}
  </header>
);

/**
 * Agenda do mês somente para consulta (calendário, lista do dia e ficha do evento), no mesmo visual da Agenda da administração.
 * `href` monta os links da própria tela (troca de dia, de mês e abertura do evento).
 */
export async function AgendaMesConsulta(p: {
  pool: pg.Pool; ctx: Contexto; itens: ItemAgenda[]; data: string; hoje: string; titulo: string; anterior: string; proximo: string;
  evento?: string; href: (q: { data?: string; evento?: string }) => string;
}) {
  const { itens, data, hoje, href } = p;
  const doDia = (d: string) => itens.filter((i) => i.data === d);
  const diasDoMes = gradeDoMes(data).filter((d) => d.slice(0, 7) === data.slice(0, 7));
  const primeiraColuna = new Date(`${diasDoMes[0]}T12:00:00Z`).getUTCDay() + 1;
  const sel = p.evento ? itens.find((i) => i.id === p.evento) ?? null : null;
  const ft = sel?.origem === 'food_truck' ? await fichaPublicaDaVisita(p.pool, p.ctx, sel.id).catch(() => null) : null;
  const cardapio = ft ? linkSeguro(ft.cardapioUrl) : null;
  // Para moradores, o WhatsApp só aparece se o fornecedor autorizou a divulgação.
  const zap = ft && ft.whatsappDivulgacao && ft.whatsapp ? { tel: telefoneFormatado(ft.whatsapp), link: linkWhatsapp(ft.whatsapp, MENSAGEM_WHATSAPP_PADRAO) } : null;
  const insta = ft?.instagram ? linkInstagram(ft.instagram) : null;
  const simNao = (v: boolean | null) => (v === null ? null : v ? 'Sim' : 'Não');
  const linhas: [string, string | null][] = ft ? ([
    ['Tipos de comida', ft.tiposAlimento === 'Não classificado' ? null : ft.tiposAlimento],
    ['Especialidade', ft.especialidade],
    ['O que oferece', ft.descricao],
    ['Formas de pagamento', ft.formasPagamento.map((f) => FORMAS_PAGAMENTO[f as keyof typeof FORMAS_PAGAMENTO] ?? f).join(', ') || null],
    ['Aceita encomendas', simNao(ft.aceitaEncomendas)],
    ['Faz entrega', simNao(ft.fazEntrega)],
    ['Observação', ft.observacaoComercial],
  ] as [string, string | null][]).filter(([, v]) => v) : [];

  return (
    <div className={sel ? 'agenda-layout com-painel' : 'agenda-layout'}>
      <section className="agenda-oficial-mes" aria-label="Agenda do mês">
        <section className="painel-cartao agenda-oficial-calendario">
          <Faixa titulo="Agenda" />
          <div className="agenda-oficial-mes-corpo">
            <div className="agenda-oficial-mes-nav">
              <Link href={href({ data: p.anterior })} aria-label="Mês anterior">‹</Link>
              <strong>{p.titulo}</strong>
              <Link href={href({ data: p.proximo })} aria-label="Próximo mês">›</Link>
            </div>
            <div className="agenda-oficial-grade">
              {DIAS.map((d) => <span key={d} className="agenda-oficial-dia-semana">{d}</span>)}
              {diasDoMes.map((d, k) => (
                <Link href={href({ data: d })} key={d} className={`agenda-oficial-dia${d === data ? ' selecionado' : ''}${d === hoje ? ' hoje' : ''}`}
                  style={k === 0 ? { gridColumnStart: primeiraColuna } : undefined} aria-current={d === data ? 'date' : undefined}
                  aria-label={`${dataPorExtenso(d)}, ${doDia(d).length} eventos`}>
                  <strong>{Number(d.slice(8))}</strong>
                </Link>
              ))}
            </div>
          </div>
        </section>
        <section className="painel-cartao agenda-oficial-eventos">
          <Faixa titulo={dataPorExtenso(data)} />
          <div className="agenda-oficial-eventos-corpo">
            {doDia(data).length === 0 ? <p className="perfis-vazio">Nenhum evento nesta data.</p> : (
              <div className="agenda-oficial-tabela-scroll"><table className={`agenda-oficial-tabela${doDia(data).length > 12 ? ' linhas-muitas' : doDia(data).length > 8 ? ' linhas-medias' : ''}`}>
                <thead><tr><th scope="col">Horário</th><th scope="col">Evento</th><th scope="col">Agenda</th></tr></thead>
                <tbody>{doDia(data).map((i) => (
                  <tr key={i.id}>
                    <td>{horario(i)}</td>
                    <td><Link className="agenda-oficial-evento-link" href={href({ data, evento: i.id })}><ImagemAgenda src={i.imagemUrl} titulo={tituloItem(i)} calendario={i.calendario} /><span>{tituloItem(i)}</span></Link></td>
                    <td><span className="agenda-oficial-categoria"><i className={`agenda-oficial-bolinha bolinha-${i.calendario}`} />{CALENDARIOS[i.calendario]}</span></td>
                  </tr>
                ))}</tbody>
              </table></div>
            )}
          </div>
        </section>
      </section>
      {sel && (
        <aside className="painel-cartao agenda-painel" aria-label="Detalhes do evento">
          <Faixa titulo="Evento" acao={<Link href={href({ data })} className="painel-faixa-acao agenda-painel-fechar" aria-label="Fechar">✕</Link>} />
          <dl className="processo-dados">
            <div><dt>Evento</dt><dd className="agenda-oficial-evento-link"><ImagemAgenda src={sel.imagemUrl} titulo={tituloItem(sel)} calendario={sel.calendario} /><span>{tituloItem(sel)}</span></dd></div>
            <div><dt>Data</dt><dd>{dataCurta(sel.data)}</dd></div>
            <div><dt>Horário</dt><dd>{sel.horaInicio ? `${hm(sel.horaInicio)}${sel.horaFim ? ` às ${hm(sel.horaFim)}` : ''}` : 'Dia todo'}</dd></div>
            <div><dt>Agenda</dt><dd>{CALENDARIOS[sel.calendario]}</dd></div>
            {sel.tipo && <div><dt>Categoria</dt><dd>{TIPOS_EVENTO[sel.tipo]}</dd></div>}
            {sel.local && <div><dt>Local</dt><dd>{sel.local}</dd></div>}
            {sel.responsavel && <div><dt>Responsável</dt><dd>{sel.responsavel}</dd></div>}
            {sel.descricao && <div><dt>Descrição</dt><dd>{sel.descricao}</dd></div>}
          </dl>
          {ft && (
            <div className="agenda-ficha-ft">
              {(linhas.length > 0 || zap) && <dl className="processo-dados">
                {zap?.tel && <div><dt>WhatsApp</dt><dd className="agenda-whatsapp"><span>{zap.tel}</span>
                  {zap.link && <a href={zap.link} target="_blank" rel="noopener noreferrer" className="agenda-whatsapp-icone" aria-label={`Conversar no WhatsApp: ${zap.tel}`} title="Abrir no WhatsApp">
                    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path fill="currentColor" d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.1l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.2-.4.7-1.4.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.1-1.2l-.4-.3Z" /></svg>
                  </a>}
                </dd></div>}
                {linhas.map(([r, v]) => <div key={r}><dt>{r}</dt><dd>{v}</dd></div>)}
              </dl>}
              <div className="agenda-ficha-acoes">
                {cardapio && <a className="botao" href={cardapio} target="_blank" rel="noopener noreferrer">Ver cardápio</a>}
                {insta && <a className="botao agenda-botao-instagram" href={insta} target="_blank" rel="noopener noreferrer">Instagram</a>}
              </div>
            </div>
          )}
        </aside>
      )}
    </div>
  );
}
