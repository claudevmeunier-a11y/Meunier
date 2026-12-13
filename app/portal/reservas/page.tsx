import Link from 'next/link';
import { redirect } from 'next/navigation';
import { calendarioDoMes, horariosDoDia, listarEspacos, minhasReservas } from '@/src/reservas/servico';
import { hojeEmSaoPaulo } from '@/src/cadastro/aniversarios';
import { comOrganizacao } from '@/src/nucleo/db';
import { permissoesEfetivas } from '@/src/autorizacao/permissoes';
import { obterPool } from '@/src/nucleo/pool';
import { exigirAcessoPortal, sessaoBase } from '@/src/site/sessao';
import { cancelarReservaAcao, solicitarReservaAcao } from './acoes';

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
  const mesAtual = mes && /^\d{4}-\d{2}$/.test(mes) ? mes : hoje.slice(0, 7);
  const espacos = await listarEspacos(pool, sessao.ctx);
  const atual = espacos.find((e) => e.id === espaco) ?? espacos[0];
  const minhas = pode ? await minhasReservas(pool, sessao.ctx) : [];

  if (!atual) {
    return (
      <div className="perfis-tela portal-tela">
        <h1>Reservas</h1>
        <p className="perfis-aviso">Nenhum espaço disponível para reserva no momento.</p>
      </div>
    );
  }

  const calendario = await calendarioDoMes(pool, sessao.ctx, atual.id, mesAtual);
  const diaSel = dia && calendario.some((d) => d.data === dia) ? dia : undefined;
  const horarios = diaSel ? await horariosDoDia(pool, sessao.ctx, atual.id, diaSel) : [];
  const [ano, m] = mesAtual.split('-').map(Number);
  const primeiroDia = new Date(Date.UTC(ano, m - 1, 1)).getUTCDay();
  const link = (extra: string) => `${CAMINHO}?espaco=${atual.id}&mes=${mesAtual}${extra}`;

  return (
    <div className="perfis-tela portal-tela reservas-tela">
      <h1>Reservas</h1>
      {ok && <p role="status" className="perfis-aviso">{ok}</p>}
      {erro && <p role="alert" className="perfis-aviso perfis-aviso-erro">{erro}</p>}

      <nav aria-label="Espaços" className="reservas-espacos">
        {espacos.map((e) => (
          <Link key={e.id} href={`${CAMINHO}?espaco=${e.id}`} aria-current={e.id === atual.id ? 'page' : undefined} className={e.id === atual.id ? 'reservas-espaco reservas-espaco-ativo' : 'reservas-espaco'}>
            {e.nome}
          </Link>
        ))}
      </nav>

      <section className="reservas-detalhes" aria-labelledby="det-titulo">
        <h2 id="det-titulo">{atual.nome}</h2>
        {atual.descricao && <p>{atual.descricao}</p>}
        <dl>
          <div><dt>Aprovação</dt><dd>{atual.aprovacao === 'automatica' ? 'Automática' : 'Requer aprovação'}</dd></div>
          {atual.capacidade && <div><dt>Capacidade</dt><dd>{atual.capacidade} pessoas</dd></div>}
          <div><dt>Duração por reserva</dt><dd>{atual.duracaoMinutos >= 60 ? `${atual.duracaoMinutos / 60}h`.replace('1.5h', '1h30') : `${atual.duracaoMinutos} min`}</dd></div>
          <div><dt>Mobiliado</dt><dd>{atual.mobiliado ? 'Sim' : 'Não'}</dd></div>
          <div><dt>Funcionamento</dt><dd>{String(atual.funcionamentoInicio).padStart(2, '0')}:00 — {String(atual.funcionamentoFim).padStart(2, '0')}:00</dd></div>
        </dl>
      </section>

      <section className="reservas-calendario" aria-labelledby="cal-titulo">
        <header className="reservas-mes">
          <Link href={`${CAMINHO}?espaco=${atual.id}&mes=${mesVizinho(mesAtual, -1)}`} aria-label="Mês anterior">‹</Link>
          <span id="cal-titulo">{NOMES_MESES[m - 1]} de {ano}</span>
          <Link href={`${CAMINHO}?espaco=${atual.id}&mes=${mesVizinho(mesAtual, 1)}`} aria-label="Próximo mês">›</Link>
        </header>
        <div className="reservas-semana" aria-hidden="true">
          {['DOM', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SAB'].map((s) => <span key={s}>{s}</span>)}
        </div>
        <div className="reservas-dias">
          {Array.from({ length: primeiroDia }).map((_, i) => <span key={`v${i}`} />)}
          {calendario.map((d) => (
            <Link key={d.data} href={link(`&dia=${d.data}`)} className={`reservas-dia reservas-dia-${d.situacao}${d.data === diaSel ? ' reservas-dia-escolhido' : ''}`} aria-label={`${d.data.slice(8)}, ${ROTULO[d.situacao]}`}>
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
        <section className="reservas-dia-detalhe" aria-labelledby="dia-titulo">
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
                        <button type="submit" className="botao">Pedir</button>
                      </form>
                    ) : <em>Livre</em>}
                  </li>
                );
              }
              return (
                <li key={h.hora}>
                  <span>{rotulo}</span>
                  <em>{h.minha ? 'Sua reserva' : h.estado === 'aprovada' ? 'Reservado' : 'Aguardando aprovação'}{h.solicitante ? ` · ${h.solicitante}` : ''}</em>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {pode && (
        <section className="reservas-minhas" aria-labelledby="minhas-titulo">
          <h2 id="minhas-titulo">Minhas reservas</h2>
          {minhas.length === 0 ? <p>Você não tem reservas ativas.</p> : (
            <ul>
              {minhas.map((r) => (
                <li key={r.id}>
                  {r.espaco} · {r.data.split('-').reverse().join('/')} · {String(r.hora).padStart(2, '0')}:00 · {r.estado === 'aprovada' ? 'Aprovada' : 'Aguardando aprovação'}
                  <form action={cancelarReservaAcao}>
                    <input type="hidden" name="id" value={r.id} />
                    <button type="submit" className="botao">Cancelar</button>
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
