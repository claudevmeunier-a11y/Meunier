import Link from 'next/link';
import type { ReactNode } from 'react';
import { notFound } from 'next/navigation';
import { emailDoUsuario } from '@/src/identidade/servico';
import { meuPedidoMudanca } from '@/src/servicos/acompanhamento_pedido';
import { montarAcompanhamento } from '@/src/servicos/acompanhamento';
import { LinhaDoTempo } from '@/src/site/linha_do_tempo';
import { MensagensAdministracao } from '@/src/site/mensagens_administracao';
import { minhasSolicitacoes, POR_PAGINA, type SituacaoSolicitacao } from '@/src/servicos/minhas_solicitacoes';
import { ErroAutorizacao } from '@/src/nucleo/erros';
import { obterPool } from '@/src/nucleo/pool';
import { sessaoBase } from '@/src/site/sessao';
import { ACAO_SITUACAO, PageBanner, ResidentNavigation, RotuloSituacao, SERVICOS_DISPONIVEIS } from './componentes';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Minhas solicitações · Golden Park Ecolazer Residence' };

const FILTROS: { valor: string; rotulo: string }[] = [
  { valor: '', rotulo: 'Todas as situações' },
  { valor: 'analise', rotulo: 'Em análise' },
  { valor: 'pendencia', rotulo: 'Pendência' },
  { valor: 'concluida', rotulo: 'Concluída' },
  { valor: 'recusada', rotulo: 'Recusada' },
  { valor: 'cancelada', rotulo: 'Cancelada' },
];
const SITUACOES = new Set<string>(FILTROS.map((f) => f.valor).filter(Boolean));

function dataBr(iso: string) {
  return new Date(iso).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' });
}

export default async function Pagina({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sessao = await sessaoBase();
  if (!sessao) notFound();
  const parametros = await searchParams;
  const filtro = SITUACOES.has(parametros.situacao ?? '') ? (parametros.situacao as SituacaoSolicitacao) : null;
  const pagina = Math.max(1, Number.parseInt(parametros.pagina ?? '1', 10) || 1);
  const acompanhar = parametros.acompanhar ?? null;
  const pool = obterPool();

  let lista;
  let modal = null as null | ReactNode;
  try {
    const email = await emailDoUsuario(pool, sessao.ctx.usuarioId);
    if (!email) notFound();
    lista = await minhasSolicitacoes(pool, sessao.ctx, email, filtro, pagina);
    if (acompanhar) {
      const pedido = await meuPedidoMudanca(pool, sessao.ctx, email);
      if (pedido && pedido.protocolo === acompanhar) {
        modal = (
          <div className="sol-modal-fundo">
            <section role="dialog" aria-modal="true" aria-labelledby="sol-modal-titulo" className="sol-modal">
              <header>
                <h2 id="sol-modal-titulo">Acompanhar solicitação {acompanhar}</h2>
                <Link href={filtro ? `/portal/solicitacoes?situacao=${filtro}&pagina=${pagina}` : `/portal/solicitacoes?pagina=${pagina}`} className="sol-botao-secundario">Fechar</Link>
              </header>
              <LinhaDoTempo acompanhamento={montarAcompanhamento(pedido)} />
              <MensagensAdministracao mensagens={pedido.mensagens} />
              <p className="sol-ajuda">Precisa de ajuda? Fale com a administração do Golden Park.</p>
            </section>
          </div>
        );
      }
    }
  } catch (erro) {
    if (!(erro instanceof ErroAutorizacao)) throw erro;
    notFound();
  }

  const total = lista.total;
  const paginas = Math.max(1, Math.ceil(total / POR_PAGINA));
  const queryBase = filtro ? `situacao=${filtro}&` : '';

  return (
    <div className="sol-tela">
      <PageBanner titulo="Minhas solicitações" subtitulo="Abra uma solicitação e acompanhe seus protocolos." />
      <ResidentNavigation caminhoAtual="/portal/solicitacoes" />

      <section className="sol-card" aria-labelledby="sol-nova">
        <header className="sol-card-cabecalho"><h2 id="sol-nova">Nova solicitação</h2></header>
        <div className="sol-nova">
          <label htmlFor="sol-servico">Solicitações disponíveis</label>
          <select id="sol-servico" name="servico" defaultValue={SERVICOS_DISPONIVEIS[0]?.valor}>
            {SERVICOS_DISPONIVEIS.map((s) => <option key={s.valor} value={s.valor}>{s.rotulo}</option>)}
          </select>
          <Link className="sol-botao-primario" href={SERVICOS_DISPONIVEIS[0].href}>Abrir solicitação</Link>
        </div>
      </section>

      <section className="sol-card" aria-labelledby="sol-historico">
        <header className="sol-card-cabecalho sol-card-cabecalho-com-filtro">
          <h2 id="sol-historico">Histórico de solicitações</h2>
          <form method="get" className="sol-filtro">
            <label htmlFor="sol-situacao" className="sr-only">Filtrar por situação</label>
            <select id="sol-situacao" name="situacao" defaultValue={filtro ?? ''}>
              {FILTROS.map((f) => <option key={f.valor} value={f.valor}>{f.rotulo}</option>)}
            </select>
            <button type="submit" className="sol-botao-secundario">Filtrar</button>
          </form>
        </header>

        {lista.itens.length === 0 ? (
          <p className="sol-vazio">Você ainda não tem solicitações{filtro ? ' nesta situação' : ''}.</p>
        ) : (
          <>
            <table className="sol-tabela">
              <thead>
                <tr><th scope="col">Protocolo</th><th scope="col">Solicitação</th><th scope="col">Data</th><th scope="col">Situação</th><th scope="col">Ação</th></tr>
              </thead>
              <tbody>
                {lista.itens.map((s) => (
                  <tr key={s.protocolo}>
                    <td>{s.protocolo}</td>
                    <td>{s.tipo}</td>
                    <td>{dataBr(s.criadaEm)}</td>
                    <td><RotuloSituacao situacao={s.situacao} /></td>
                    <td><Link href={`/portal/solicitacoes?${queryBase}pagina=${pagina}&acompanhar=${s.protocolo}`}>{ACAO_SITUACAO[s.situacao]}</Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
            <ul className="sol-cartoes">
              {lista.itens.map((s) => (
                <li key={s.protocolo} className="sol-cartao">
                  <h3>{s.tipo}</h3>
                  <dl>
                    <div><dt>Protocolo</dt><dd>{s.protocolo}</dd></div>
                    <div><dt>Data</dt><dd>{dataBr(s.criadaEm)}</dd></div>
                  </dl>
                  <RotuloSituacao situacao={s.situacao} />
                  <Link href={`/portal/solicitacoes?${queryBase}pagina=${pagina}&acompanhar=${s.protocolo}`}>{ACAO_SITUACAO[s.situacao]}</Link>
                </li>
              ))}
            </ul>
            <nav aria-label="Paginação" className="sol-paginacao">
              {pagina > 1 && <Link href={`/portal/solicitacoes?${queryBase}pagina=${pagina - 1}`}>Anterior</Link>}
              <span>Página {pagina} de {paginas}</span>
              {pagina < paginas && <Link href={`/portal/solicitacoes?${queryBase}pagina=${pagina + 1}`}>Próxima</Link>}
            </nav>
          </>
        )}
      </section>

      {modal}
    </div>
  );
}
