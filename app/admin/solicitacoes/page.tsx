import Link from 'next/link';
import { exigirAdministracao } from '@/src/site/sessao';
import { comOrganizacao } from '@/src/nucleo/db';
import { obterPool } from '@/src/nucleo/pool';
import { permissoesEfetivas } from '@/src/autorizacao/permissoes';
import { FILTROS, POR_PAGINA, TIPOS, listarSolicitacoes, type Filtro, type LinhaSolicitacao } from '@/src/painel/solicitacoes';
import { situacaoPrazo, type SituacaoPrazo } from '@/src/painel/administrativo';
import { dataCurta, hojeSaoPaulo } from '@/src/painel/datas';
import { FilaOcorrenciasMoradores } from '@/src/site/admin/fila-ocorrencias';
import { responderOcorrenciaAcao } from './acoes';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Ocorrências · Administração · Golden Park Ecolazer Residence' };

const SITUACAO: Record<LinhaSolicitacao['situacao'], { rotulo: string; classe: string }> = {
  nova: { rotulo: 'Nova', classe: 'status-inicio' },
  em_analise: { rotulo: 'Em análise', classe: 'status-andamento' },
  aprovada: { rotulo: 'Aprovada', classe: 'status-ok' },
  recusada: { rotulo: 'Recusada', classe: 'status-pendencia' },
};
const ROTULO_PRAZO: Record<SituacaoPrazo, string> = { vencido: 'Vencido', hoje: 'Hoje', amanha: 'Amanhã', futuro: '', sem_prazo: 'Sem prazo' };

type Busca = { filtro?: string; tipo?: string; q?: string; pagina?: string; ok?: string; erro?: string };

function url(b: Busca): string {
  const p = new URLSearchParams(Object.entries(b).filter(([, v]) => v) as [string, string][]);
  const s = p.toString();
  return `/admin/solicitacoes${s ? `?${s}` : ''}`;
}

export default async function Pagina({ searchParams }: { searchParams: Promise<Busca> }) {
  const { ctx } = await exigirAdministracao();
  const busca = await searchParams;
  const permissoes = await comOrganizacao(obterPool(), ctx.organizacaoId, (c) => permissoesEfetivas(c, ctx));
  const verSolicitacoes = permissoes.has('servicos.decidir');
  const verOcorrencias = permissoes.has('ocorrencias.administrar');
  if (!verSolicitacoes && !verOcorrencias) {
    return <><p className="perfis-aviso perfis-aviso-erro" role="alert">Sua conta não tem permissão para ver as ocorrências.</p></>;
  }
  const hoje = hojeSaoPaulo();
  let dados: Awaited<ReturnType<typeof listarSolicitacoes>> | null = null;
  if (verSolicitacoes) try {
    dados = await listarSolicitacoes(obterPool(), ctx, { filtro: busca.filtro, tipo: busca.tipo, termo: busca.q, pagina: Number(busca.pagina) || 1 }, hoje);
  } catch { /* mostrado abaixo */ }
  const filtro: Filtro = dados?.filtro ?? 'abertas';
  const paginas = dados ? Math.max(1, Math.ceil(dados.total / POR_PAGINA)) : 1;
  const base: Busca = { filtro, tipo: dados?.tipo ?? undefined, q: busca.q };

  return (
    <>
      <div className="painel-topo">
        <div>
          <h1 className="painel-titulo">Ocorrências</h1>
          <p className="painel-data">Serviços online e pedidos dos moradores abertos pelo portal, pelo site e pela administração.</p>
        </div>
      </div>
      {busca.ok && <p className="perfis-aviso" role="status">{busca.ok}</p>}
      {busca.erro && <p className="perfis-aviso perfis-aviso-erro" role="alert">{busca.erro}</p>}

      {verSolicitacoes && (<>

      <nav className="lista-filtros" aria-label="Filtrar por situação">
        {(Object.keys(FILTROS) as Filtro[]).map((f) => (
          <Link key={f} href={url({ ...base, filtro: f })} aria-current={f === filtro ? 'page' : undefined}>{FILTROS[f]}</Link>
        ))}
      </nav>

      <form className="lista-busca" action="/admin/solicitacoes" role="search">
        <input type="hidden" name="filtro" value={filtro} />
        <label htmlFor="tipo">Tipo</label>
        <select id="tipo" name="tipo" defaultValue={dados?.tipo ?? ''}>
          <option value="">Todos</option>
          {(Object.keys(TIPOS) as (keyof typeof TIPOS)[]).map((t) => <option key={t} value={t}>{TIPOS[t]}</option>)}
        </select>
        <label htmlFor="q">Protocolo ou unidade</label>
        <input id="q" name="q" type="search" maxLength={60} defaultValue={busca.q ?? ''} />
        <button type="submit" className="botao">Filtrar</button>
      </form>

      <section className="painel-cartao" aria-labelledby="lista-titulo">
        <header className="painel-faixa">
          <h2 id="lista-titulo">{FILTROS[filtro]}</h2>
          {dados && <span className="painel-faixa-acao">{dados.total} {dados.total === 1 ? 'solicitação' : 'solicitações'}</span>}
        </header>
        {!dados && <p className="perfis-aviso perfis-aviso-erro" role="alert">Não foi possível carregar a lista. Atualize a página para tentar de novo.</p>}
        {dados && dados.itens.length === 0 && <p className="perfis-vazio">Nenhuma solicitação encontrada.</p>}
        {dados && dados.itens.length > 0 && (
          <table className="painel-tabela">
            <thead><tr><th scope="col">Solicitação</th><th scope="col">Unidade</th><th scope="col">Aberta em</th><th scope="col">Prazo</th><th scope="col">Situação</th><th scope="col">Ação</th></tr></thead>
            <tbody>
              {dados.itens.map((s) => {
                const aberta = s.situacao === 'nova' || s.situacao === 'em_analise';
                const sit = situacaoPrazo(s.prazo, hoje);
                return (
                  <tr key={`${s.tipo}-${s.id}`}>
                    <td data-rotulo="Solicitação"><strong>{TIPOS[s.tipo]}</strong><small>{s.protocolo}</small></td>
                    <td data-rotulo="Unidade">{s.unidade}</td>
                    <td data-rotulo="Aberta em">{dataCurta(s.abertaEm.slice(0, 10))}</td>
                    <td data-rotulo="Prazo">{!aberta ? '—' : sit === 'futuro' ? dataCurta(s.prazo!) : <span className={`painel-selo painel-selo-${sit}`}>{ROTULO_PRAZO[sit]}</span>}</td>
                    <td data-rotulo="Situação"><span className={`status ${SITUACAO[s.situacao].classe}`}>{SITUACAO[s.situacao].rotulo}</span></td>
                    <td><Link className="painel-analisar" href={`/admin/servicos/${s.tipo}/${s.id}`}>{aberta ? 'Analisar ›' : 'Ver ›'}</Link></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
        {dados && paginas > 1 && (
          <nav className="lista-paginas" aria-label="Paginação">
            {dados.pagina > 1 && <Link href={url({ ...base, pagina: String(dados.pagina - 1) })}>‹ Anterior</Link>}
            <span>Página {dados.pagina} de {paginas}</span>
            {dados.pagina < paginas && <Link href={url({ ...base, pagina: String(dados.pagina + 1) })}>Próxima ›</Link>}
          </nav>
        )}
      </section>
      </>)}

      {verOcorrencias && <FilaOcorrenciasMoradores ctx={ctx} responder={responderOcorrenciaAcao} />}
    </>
  );
}
