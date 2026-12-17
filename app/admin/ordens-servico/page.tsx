import Link from 'next/link';
import { exigirAdministracao } from '@/src/site/sessao';
import { obterPool } from '@/src/nucleo/pool';
import { ErroAutorizacao } from '@/src/nucleo/erros';
import { ESTADOS_OS, FILTROS_OS, POR_PAGINA_OS, PRIORIDADES_OS, SETORES_OS, listarOrdens, type FiltroOs, type SetorOs } from '@/src/ordens_servico/servico';
import { dataCurta, hojeSaoPaulo } from '@/src/painel/datas';
import { CLASSE_ESTADO } from './rotulos';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Ordens de serviço · Administração' };

type Busca = { filtro?: string; setor?: string; pagina?: string };
function url(b: Busca): string {
  const s = new URLSearchParams(Object.entries(b).filter(([, v]) => v) as [string, string][]).toString();
  return `/admin/ordens-servico${s ? `?${s}` : ''}`;
}

export default async function Pagina({ searchParams }: { searchParams: Promise<Busca> }) {
  const { ctx } = await exigirAdministracao();
  const busca = await searchParams;
  let dados: Awaited<ReturnType<typeof listarOrdens>>;
  try {
    dados = await listarOrdens(obterPool(), ctx, { filtro: busca.filtro, setor: busca.setor, pagina: Number(busca.pagina) || 1 });
  } catch (erro) {
    if (erro instanceof ErroAutorizacao) return <p role="alert" className="perfis-aviso perfis-aviso-erro">Sua conta não tem permissão para ver as ordens de serviço.</p>;
    throw erro;
  }
  const hoje = hojeSaoPaulo();
  const { filtro, setor, acesso } = dados;
  const paginas = Math.max(1, Math.ceil(dados.total / POR_PAGINA_OS));

  return (
    <>
      <div className="painel-topo">
        <div>
          <h1 className="painel-titulo">Ordens de serviço</h1>
          <p className="painel-data">{acesso.setores.map((s) => SETORES_OS[s]).join(' e ')}</p>
        </div>
        {acesso.gerencia && <Link href="/admin/ordens-servico/nova" className="botao agenda-novo">＋ Nova ordem</Link>}
      </div>

      <nav className="lista-filtros" aria-label="Filtrar por situação">
        {(Object.keys(FILTROS_OS) as FiltroOs[]).map((f) => (
          <Link key={f} href={url({ filtro: f, setor: setor ?? undefined })} aria-current={f === filtro ? 'page' : undefined}>{FILTROS_OS[f]}</Link>
        ))}
      </nav>
      {acesso.setores.length > 1 && (
        <nav className="lista-filtros" aria-label="Filtrar por setor">
          <Link href={url({ filtro })} aria-current={!setor ? 'page' : undefined}>Todos os setores</Link>
          {acesso.setores.map((s: SetorOs) => (
            <Link key={s} href={url({ filtro, setor: s })} aria-current={s === setor ? 'page' : undefined}>{SETORES_OS[s]}</Link>
          ))}
        </nav>
      )}

      <section className="painel-cartao" aria-labelledby="os-lista">
        <header className="painel-faixa">
          <h2 id="os-lista">{FILTROS_OS[filtro]}</h2>
          <span className="painel-faixa-acao">{dados.total} {dados.total === 1 ? 'ordem' : 'ordens'}</span>
        </header>
        {dados.itens.length === 0 ? <p className="perfis-vazio">Nenhuma ordem de serviço encontrada.</p> : (
          <table className="painel-tabela">
            <thead><tr><th scope="col">Ordem</th><th scope="col">Setor</th><th scope="col">Local</th><th scope="col">Prioridade</th><th scope="col">Prazo</th><th scope="col">Situação</th><th scope="col">Ação</th></tr></thead>
            <tbody>
              {dados.itens.map((o) => {
                const vencida = Boolean(o.prazo && o.prazo < hoje && (o.estado === 'aberta' || o.estado === 'em_execucao'));
                return (
                  <tr key={o.id}>
                    <td><strong>{o.titulo}</strong><small>{o.numero}{o.responsavel ? ` · ${o.responsavel}` : ''}</small></td>
                    <td data-rotulo="Setor">{SETORES_OS[o.setor]}</td>
                    <td data-rotulo="Local">{o.local}</td>
                    <td data-rotulo="Prioridade">{PRIORIDADES_OS[o.prioridade]}</td>
                    <td data-rotulo="Prazo">{o.prazo ? <>{dataCurta(o.prazo)}{vencida && <> <span className="painel-selo painel-selo-vencido">Vencido</span></>}</> : 'Sem prazo'}</td>
                    <td data-rotulo="Situação"><span className={`status ${CLASSE_ESTADO[o.estado]}`}>{ESTADOS_OS[o.estado]}</span></td>
                    <td><Link className="painel-analisar" href={`/admin/ordens-servico/${o.id}`} aria-label={`Abrir ${o.numero}`}>Abrir ›</Link></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
        {paginas > 1 && (
          <nav className="lista-paginas" aria-label="Paginação">
            {dados.pagina > 1 && <Link href={url({ filtro, setor: setor ?? undefined, pagina: String(dados.pagina - 1) })}>‹ Anterior</Link>}
            <span>Página {dados.pagina} de {paginas}</span>
            {dados.pagina < paginas && <Link href={url({ filtro, setor: setor ?? undefined, pagina: String(dados.pagina + 1) })}>Próxima ›</Link>}
          </nav>
        )}
      </section>
    </>
  );
}
