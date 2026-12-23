import { redirect } from 'next/navigation';
import { obterPool } from '@/src/nucleo/pool';
import { sessaoBase } from '@/src/site/sessao';
import { listarAgenda } from '@/src/painel/agenda';
import { CALENDARIOS } from '@/src/servicos/eventos_associacao';
import { FORMAS_PAGAMENTO, fichaPublicaDaVisita } from '@/src/servicos/food_truck_ficha';
import { linkInstagram, linkSeguro, linkWhatsapp, MENSAGEM_WHATSAPP_PADRAO, telefoneFormatado } from '@/src/servicos/publicacao_agenda/links';
import './evento.css';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Evento · Portal do morador · Golden Park Ecolazer Residence' };

const hm = (h: string | null) => (h ?? '').slice(0, 5);

/** Informações completas de um evento da Agenda Oficial, montadas da ficha do evento ou da ficha do food truck. */
export default async function Pagina({ searchParams }: { searchParams: Promise<{ data?: string; id?: string }> }) {
  const sessao = await sessaoBase();
  const { data = '', id = '' } = await searchParams;
  if (!sessao) redirect(`/entrar?destino=${encodeURIComponent(`/portal/agenda/evento?data=${data}&id=${id}`)}`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data) || !id) redirect('/portal/eventos');
  const pool = obterPool();
  const itens = await listarAgenda(pool, sessao.ctx, data, data).then((a) => a.itens).catch(() => null);
  if (!itens) return <div className="perfis-tela portal-tela"><p role="alert" className="perfis-aviso perfis-aviso-erro">Sua conta não tem acesso à agenda.</p></div>;
  const e = itens.find((i) => i.id === id);
  if (!e) return <div className="perfis-tela portal-tela"><p className="perfis-vazio">Evento não encontrado. Ele pode ter sido cancelado.</p><p><a className="botao" href="/portal/eventos">Ver agenda completa</a></p></div>;
  const ft = e.origem === 'food_truck' ? await fichaPublicaDaVisita(pool, sessao.ctx, e.id).catch(() => null) : null;
  const nome = ft?.nome ?? e.nomeExibicao ?? e.titulo;
  const dataBr = new Date(`${e.data}T12:00:00Z`).toLocaleDateString('pt-BR', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const horario = e.horaInicio ? `${hm(e.horaInicio)}${e.horaFim ? ` às ${hm(e.horaFim)}` : ''}` : 'Dia todo';
  const cardapio = ft ? linkSeguro(ft.cardapioUrl) : null;
  const zap = ft && ft.whatsappDivulgacao && ft.whatsapp ? { tel: telefoneFormatado(ft.whatsapp), link: linkWhatsapp(ft.whatsapp, MENSAGEM_WHATSAPP_PADRAO) } : null;
  const insta = ft?.instagram ? linkInstagram(ft.instagram) : null;
  const simNao = (v: boolean | null) => (v === null ? null : v ? 'Sim' : 'Não');
  const linhas: [string, React.ReactNode][] = ft ? ([
    ['Tipos de comida', ft.tiposAlimento === 'Não classificado' ? null : ft.tiposAlimento],
    ['Especialidade', ft.especialidade],
    ['O que oferece', ft.descricao],
    ['Formas de pagamento', ft.formasPagamento.map((f) => FORMAS_PAGAMENTO[f as keyof typeof FORMAS_PAGAMENTO] ?? f).join(', ') || null],
    ['Aceita encomendas antecipadas', simNao(ft.aceitaEncomendas)],
    ['Faz entrega nas residências', simNao(ft.fazEntrega)],
    ['Observação', ft.observacaoComercial],
  ] as [string, React.ReactNode][]).filter(([, v]) => v) : ([
    ['Local', e.local],
    ['Responsável', e.responsavel],
    ['Descrição', e.descricao],
  ] as [string, React.ReactNode][]).filter(([, v]) => v);
  return (
    <div className="perfis-tela portal-tela evento-detalhe">
      <p><a className="ft-voltar-texto" href="/portal">‹ Voltar ao início</a></p>
      <article className="evento-cartao">
        {e.imagemUrl && <div className={`evento-imagem${e.origem === 'food_truck' ? ' evento-imagem-logo' : ''}`}><img src={e.imagemUrl} alt={`Imagem de ${nome}`} /></div>}
        <div className="evento-corpo">
          <span className="evento-selo">{CALENDARIOS[e.calendario] ?? 'Associação'}</span>
          <h1>{nome}</h1>
          <p className="evento-quando"><strong>{dataBr.charAt(0).toUpperCase() + dataBr.slice(1)}</strong> · {horario}</p>
          {linhas.length > 0 && <dl className="evento-dados">{linhas.map(([r, v]) => <div key={r}><dt>{r}</dt><dd>{v}</dd></div>)}</dl>}
          <div className="evento-acoes">
            {cardapio && <a className="botao" href={cardapio} target="_blank" rel="noopener noreferrer">Ver cardápio</a>}
            {zap?.link && <a className="botao" href={zap.link} target="_blank" rel="noopener noreferrer">Pedir pelo WhatsApp{zap.tel ? ` · ${zap.tel}` : ''}</a>}
            {insta && <a className="botao botao-secundario" href={insta} target="_blank" rel="noopener noreferrer">Instagram</a>}
            <a className="botao botao-secundario" href="/portal/eventos">Agenda completa</a>
          </div>
        </div>
      </article>
    </div>
  );
}
