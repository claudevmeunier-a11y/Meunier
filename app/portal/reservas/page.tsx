import Link from 'next/link';
import { redirect } from 'next/navigation';
import { calendarioDoMes, horariosDoDia, listarEspacos, minhasReservas } from '@/src/reservas/servico';
import { hojeEmSaoPaulo } from '@/src/cadastro/aniversarios';
import { comOrganizacao } from '@/src/nucleo/db';
import { permissoesEfetivas } from '@/src/autorizacao/permissoes';
import { obterPool } from '@/src/nucleo/pool';
import { exigirAcessoPortal, sessaoBase } from '@/src/site/sessao';
import { cancelarReservaAcao, solicitarReservaAcao } from './acoes';
import { Icone } from '@/src/site/icones';
import { BotaoVisualizarDocumento } from '@/src/site/document-viewer';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Reservas · Golden Park Ecolazer Residence' };

const CAMINHO = '/portal/reservas';
const ROTULO: Record<string, string> = { disponivel: 'Disponível', com_reservas: 'Com reservas', aguardando: 'Aguardando aprovação', indisponivel: 'Indisponível', passado: 'Passou' };
const NOMES_MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

function mesVizinho(mes: string, delta: number): string {
  const [a, m] = mes.split('-').map(Number);
  const d = new Date(Date.UTC(a, m - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

function duracaoTexto(min: number): string {
  if (min < 60) return `${min} min`;
  if (min === 60) return '1h';
  return `${Math.floor(min / 60)}h${min % 60 ? String(min % 60).padStart(2, '0') : ''}`;
}

export default async function Pagina({ searchParams }: { searchParams: Promise<{ espaco?: string; mes?: string; dia?: string; ok?: string; erro?: string }> }) {
  const sessao = await sessaoBase();
  if (!sessao) redirect('/entrar?destino=/portal/reservas');
  await exigirAcessoPortal(sessao);
  const pool = obterPool();
  const permissoes = await comOrganizacao(pool, sessao.ctx.organizacaoId, (c) => permissoesEfetivas(c, sessao.ctx));
  if (!permissoes.has('reservas.ver')) return <p role="alert">Sua conta não tem acesso às reservas.</p>;
  const pode = permissoes.has('reservas.solicitar');
  const { espaco, mes, dia, ok, erro } = await searchParams;
  const hoje = hojeEmSaoPaulo();
  const espacos = await listarEspacos(pool, sessao.ctx);
  const minhas = pode ? await minhasReservas(pool, sessao.ctx) : [];
  const aviso = (
    <>
      {ok && <p role="status" className="perfis-aviso">{ok}</p>}
      {erro && <p role="alert" className="perfis-aviso perfis-aviso-erro">{erro}</p>}
    </>
  );

  // Lista de espaços (tela inicial das reservas).
  const atual = espacos.find((e) => e.id === espaco);
  if (!atual) {
    return (
      <div className="perfis-tela portal-tela reservas-tela">
        <div className="reservas-topo reservas-cabecalho">
          <Icone chave="calendario" />
          <div>
            <h1>Reservas</h1>
            <p className="reservas-subtitulo">Reserve e aproveite os espaços de lazer do Golden Park.</p>
          </div>
        </div>
        <hr className="reservas-divisoria" />
        {aviso}
        {espacos.length === 0 && <p className="perfis-aviso">Nenhum espaço disponível para reserva no momento.</p>}
        <ul className="reservas-lista">
          {espacos.map((e) => (
            <li key={e.id} className="cartao reservas-cartao reservas-cartao-linha">
              <div className="reservas-foto">
                {e.temFoto
                  ? <img src={`${CAMINHO}/foto/${e.id}`} alt={`Foto: ${e.nome}`} loading="lazy" />
                  : <span className="reservas-foto-vazia" aria-hidden="true"><Icone chave="predio" /></span>}
              </div>
              <div className="reservas-cartao-conteudo">
              <h2>{e.nome}</h2>
              {e.descricao && <p className="reservas-cartao-descricao">{e.descricao}</p>}
              <p className="reservas-selos">
                <span className={e.aprovacao === 'automatica' ? 'reservas-selo reservas-selo-ok' : 'reservas-selo reservas-selo-aviso'}>
                  <Icone chave={e.aprovacao === 'automatica' ? 'confirmar' : 'escudo'} />
                  {e.aprovacao === 'automatica' ? 'Aprovação automática' : 'Requer aprovação'}
                </span>
                <span className="reservas-selo"><Icone chave="moeda" />{e.preco === null ? 'Gratuito' : `R$ ${e.preco.toFixed(2).replace('.', ',')}`}</span>
                <span className="reservas-selo"><Icone chave="relogio" />{duracaoTexto(e.duracaoMinutos)} por reserva</span>
                {e.capacidade && <span className="reservas-selo"><Icone chave="pessoas" />{e.capacidade} pessoas</span>}
              </p>
              <div className="reservas-acoes">
                <Link href={`${CAMINHO}?espaco=${e.id}`} className="reservas-botao-detalhes">Detalhes</Link>
                {pode && <Link href={`${CAMINHO}?espaco=${e.id}#calendario`} className="reservas-botao-reservar"><Icone chave="calendario" />Reservar</Link>}
              </div>
              </div>
            </li>
          ))}
        </ul>

        {pode && (
          <section className="cartao" aria-labelledby="minhas-titulo">
            <h2 id="minhas-titulo">Minhas reservas</h2>
            {minhas.length === 0 ? <p>Você não tem reservas ativas.</p> : (
              <ul className="reservas-lista">
                {minhas.map((r) => (
                  <li key={r.id} className="reservas-minha">
                    <span>{r.espaco} · {r.data.split('-').reverse().join('/')} · {String(r.hora).padStart(2, '0')}:00</span>
                    <span className={r.estado === 'aprovada' ? 'reservas-selo reservas-selo-ok' : 'reservas-selo reservas-selo-aviso'}>
                      {r.estado === 'aprovada' ? '✔ Aprovada' : '● Aguardando aprovação'}
                    </span>
                    <form action={cancelarReservaAcao}>
                      <input type="hidden" name="id" value={r.id} />
                      <button type="submit" className="botao-perigo">Cancelar</button>
                    </form>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}
      </div>
    );
  }

  // Detalhes do espaço, calendário e horários.
  const mesAtual = mes && /^\d{4}-\d{2}$/.test(mes) ? mes : hoje.slice(0, 7);
  const calendario = await calendarioDoMes(pool, sessao.ctx, atual.id, mesAtual);
  const diaSel = dia && calendario.some((d) => d.data === dia) ? dia : undefined;
  const horarios = diaSel ? await horariosDoDia(pool, sessao.ctx, atual.id, diaSel) : [];
  const [ano, m] = mesAtual.split('-').map(Number);
  const primeiroDia = new Date(Date.UTC(ano, m - 1, 1)).getUTCDay();

  return (
    <div className="perfis-tela portal-tela reservas-tela">
      <div className="reservas-topo">
        <Link href={CAMINHO} className="botao-discreto">‹ Voltar</Link>
        <h1>{atual.nome}</h1>
      </div>
      {aviso}

      <section className="cartao" aria-labelledby="det-titulo">
        <h2 id="det-titulo">Detalhes</h2>
        {atual.descricao && <p>{atual.descricao}</p>}
        <dl className="reservas-dl">
          <div><dt>Aprovação</dt><dd>{atual.aprovacao === 'automatica' ? 'Automática' : 'Requer aprovação'}</dd></div>
          {atual.capacidade && <div><dt>Capacidade</dt><dd>{atual.capacidade} pessoas</dd></div>}
          <div><dt>Duração por reserva</dt><dd>{duracaoTexto(atual.duracaoMinutos)}</dd></div>
          <div><dt>Mobiliado</dt><dd>{atual.mobiliado ? 'Sim' : 'Não'}</dd></div>
          <div><dt>Funcionamento</dt><dd>{String(atual.funcionamentoInicio).padStart(2, '0')}:00 — {String(atual.funcionamentoFim).padStart(2, '0')}:00</dd></div>
          <div><dt>Valor</dt><dd>{atual.preco === null ? 'Gratuito' : `R$ ${atual.preco.toFixed(2).replace('.', ',')}`}</dd></div>
        </dl>
        {atual.temRegras && (
          <p className="reservas-regras">
            <BotaoVisualizarDocumento className="dv-link" doc={{ url: `${CAMINHO}/regras/${atual.id}?modo=visualizar`, urlDownload: `${CAMINHO}/regras/${atual.id}`, nome: `Regras de uso · ${atual.nome}`, categoria: 'Reservas', permitirImpressao: true }}>Abrir regras de uso (PDF)</BotaoVisualizarDocumento>
          </p>
        )}
      </section>

      <section className="cartao" id="calendario" aria-labelledby="cal-titulo">
        <header className="reservas-mes">
          <Link href={`${CAMINHO}?espaco=${atual.id}&mes=${mesVizinho(mesAtual, -1)}`} aria-label="Mês anterior">‹</Link>
          <h2 id="cal-titulo">{NOMES_MESES[m - 1]} de {ano}</h2>
          <Link href={`${CAMINHO}?espaco=${atual.id}&mes=${mesVizinho(mesAtual, 1)}`} aria-label="Próximo mês">›</Link>
        </header>
        <div className="reservas-semana" aria-hidden="true">
          {['DOM', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SAB'].map((s) => <span key={s}>{s}</span>)}
        </div>
        <div className="reservas-dias">
          {Array.from({ length: primeiroDia }).map((_, i) => <span key={`v${i}`} />)}
          {calendario.map((d) => (
            <Link key={d.data} href={`${CAMINHO}?espaco=${atual.id}&mes=${mesAtual}&dia=${d.data}#dia`} className={`reservas-dia reservas-dia-${d.situacao}${d.data === diaSel ? ' reservas-dia-escolhido' : ''}`} aria-label={`${d.data.slice(8)}, ${ROTULO[d.situacao]}`}>
              {Number(d.data.slice(8))}
            </Link>
          ))}
        </div>
        <ul className="reservas-legenda" aria-label="Legenda">
          <li><span className="reservas-bola reservas-dia-disponivel" /> Disponível</li>
          <li><span className="reservas-bola reservas-dia-com_reservas" /> Com reservas</li>
          <li><span className="reservas-bola reservas-dia-aguardando" /> Aguardando aprovação</li>
          <li><span className="reservas-bola reservas-dia-indisponivel" /> Indisponível</li>
        </ul>
      </section>

      {diaSel && (
        <section className="cartao" id="dia" aria-labelledby="dia-titulo">
          <h2 id="dia-titulo">{diaSel.split('-').reverse().join('/')}</h2>
          <ul className="reservas-horarios">
            {horarios.map((h) => {
              const rotulo = `${String(h.hora).padStart(2, '0')}:00 — ${String(h.hora + 1).padStart(2, '0')}:00`;
              if (h.estado === 'livre') {
                return (
                  <li key={h.hora}>
                    <span>{rotulo}</span>
                    {pode && diaSel >= hoje ? (
                      <form action={solicitarReservaAcao}>
                        <input type="hidden" name="espacoId" value={atual.id} />
                        <input type="hidden" name="data" value={diaSel} />
                        <input type="hidden" name="hora" value={h.hora} />
                        <button type="submit" className="botao-verde">Reservar</button>
                      </form>
                    ) : <span className="reservas-selo">Livre</span>}
                  </li>
                );
              }
              return (
                <li key={h.hora}>
                  <span>{rotulo}</span>
                  <span className={h.estado === 'aprovada' ? 'reservas-selo reservas-selo-cinza' : 'reservas-selo reservas-selo-aviso'}>
                    {h.minha ? 'Sua reserva' : h.estado === 'aprovada' ? 'Reservado' : 'Aguardando aprovação'}{h.solicitante ? ` · ${h.solicitante}` : ''}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
