import { demonstracoes, carregarPlanoContabil } from '@/src/contabilidade/servico';
import { comOrganizacao } from '@/src/nucleo/db';
import { permissoesEfetivas } from '@/src/autorizacao/permissoes';
import { obterPool } from '@/src/nucleo/pool';
import { exigirAdministracao } from '@/src/site/sessao';
import { Icone } from '@/src/site/icones';
import { listarDemonstrativos } from '@/src/financeiro/servico';
import { importarDemonstrativoAcao, instalarPlanoAcao } from './acoes';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Contabilidade · Administração' };

const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
const reais = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const emReais = (centavos: number) => reais.format(centavos / 100);
const nomeMes = (c: string) => `${MESES[Number(c.slice(5, 7)) - 1]} de ${c.slice(0, 4)}`;

export default async function Pagina({ searchParams }: { searchParams: Promise<{ mes?: string; ok?: string; erro?: string }> }) {
  const { ctx } = await exigirAdministracao();
  const pool = obterPool();
  const permissoes = await comOrganizacao(pool, ctx.organizacaoId, (c) => permissoesEfetivas(c, ctx));
  // A contabilidade é restrita ao diretor tesoureiro e ao tesoureiro adjunto.
  if (!permissoes.has('contabilidade.ver')) {
    return (
      <div className="perfis-tela">
        <p role="alert" className="perfis-aviso">
          Esta área é restrita à tesouraria. Sua conta não tem acesso à contabilidade da associação.
        </p>
      </div>
    );
  }

  const { mes, ok, erro } = await searchParams;
  const plano = await carregarPlanoContabil(pool, ctx);
  const instalado = plano.length > 0;
  const meses = await listarDemonstrativos(pool, ctx);
  const competencia = mes && /^\d{4}-\d{2}$/.test(mes) ? mes : meses.at(-1)?.competencia ?? null;
  const dem = competencia ? await demonstracoes(pool, ctx, competencia) : null;
  const podeLancar = permissoes.has('contabilidade.lancar');

  return (
    <div className="perfis-tela">
      <div className="perfis-titulo">
        <h1>Contabilidade</h1>
        <p>Escrituração própria da associação, em partida dobrada. Acesso restrito à tesouraria.</p>
      </div>

      {ok && <p role="status" className="perfis-aviso">{ok}</p>}
      {erro && <p role="alert" className="perfis-aviso">{erro}</p>}

      {!instalado && podeLancar && (
        <section className="perfis-bloco" aria-label="Instalação">
          <div className="perfis-conteudo">
            <p>O plano de contas ainda não foi instalado nesta organização.</p>
            <form action={instalarPlanoAcao}><button type="submit" className="ds-botao">Instalar o plano de contas</button></form>
          </div>
        </section>
      )}

      {dem && (
        <>
          <section className="perfis-bloco" aria-labelledby="ctb-mes">
            <header className="perfis-faixa"><Icone chave="moeda" /><h2 id="ctb-mes">{nomeMes(dem.competencia)}</h2></header>
            <div className="perfis-conteudo">
              <nav className="ctb-meses" aria-label="Competências">
                {meses.map((m) => (
                  <a key={m.competencia} href={`/admin/contabilidade?mes=${m.competencia}`} aria-current={m.competencia === dem.competencia ? 'page' : undefined}>
                    {m.competencia}
                  </a>
                ))}
              </nav>
            </div>
          </section>

          <section className="perfis-bloco" aria-labelledby="ctb-dre">
            <header className="perfis-faixa"><Icone chave="moeda" /><h2 id="ctb-dre">Resultado do mês</h2></header>
            <div className="perfis-conteudo">
              <dl className="ctb-linhas">
                <div><dt>Receitas sem restrição</dt><dd>{emReais(dem.resultado.receitasSemRestricao)}</dd></div>
                {dem.resultado.despesasPorGrupo.map((g) => (
                  <div key={g.codigo}><dt>(−) {g.nome}</dt><dd>{emReais(g.valor)}</dd></div>
                ))}
                <div className="ctb-destaque"><dt>Resultado operacional</dt><dd>{emReais(dem.resultado.resultadoOperacional)}</dd></div>
                <div><dt>Resultado financeiro</dt><dd>{emReais(dem.resultado.resultadoFinanceiro)}</dd></div>
                <div><dt>Outras receitas</dt><dd>{emReais(dem.resultado.outrasReceitas)}</dd></div>
                <div className="ctb-destaque"><dt>{dem.resultado.superavit >= 0 ? 'Superávit' : 'Déficit'} do mês</dt><dd>{emReais(dem.resultado.superavit)}</dd></div>
              </dl>
              <p className="fin-nota">Captações com restrição (fundos e taxa extraordinária) não entram no resultado: vão ao patrimônio social.</p>
            </div>
          </section>

          <section className="perfis-bloco" aria-labelledby="ctb-balanco">
            <header className="perfis-faixa"><Icone chave="escudo" /><h2 id="ctb-balanco">Balanço acumulado</h2></header>
            <div className="perfis-conteudo">
              <dl className="ctb-linhas">
                <div><dt>Ativo circulante</dt><dd>{emReais(dem.balanco.ativoCirculante)}</dd></div>
                <div><dt>Ativo não circulante</dt><dd>{emReais(dem.balanco.ativoNaoCirculante)}</dd></div>
                <div className="ctb-destaque"><dt>Total do ativo</dt><dd>{emReais(dem.balanco.totalAtivo)}</dd></div>
                <div><dt>Passivo circulante</dt><dd>{emReais(dem.balanco.passivoCirculante)}</dd></div>
                <div><dt>Passivo não circulante</dt><dd>{emReais(dem.balanco.passivoNaoCirculante)}</dd></div>
                <div><dt>Patrimônio social</dt><dd>{emReais(dem.balanco.patrimonioSocial)}</dd></div>
                <div className="ctb-destaque"><dt>Total do passivo</dt><dd>{emReais(dem.balanco.totalPassivo)}</dd></div>
              </dl>
              <p role={dem.balanco.fecha ? 'status' : 'alert'} className="fin-nota">
                {dem.balanco.fecha ? 'Ativo e passivo conferem.' : 'Ativo e passivo divergem: há lançamento sem contrapartida.'}
              </p>
            </div>
          </section>

          <section className="perfis-bloco" aria-labelledby="ctb-balancete">
            <header className="perfis-faixa"><Icone chave="grafico" /><h2 id="ctb-balancete">Balancete</h2></header>
            <div className="perfis-conteudo">
              <table className="ctb-tabela">
                <caption className="sr-only">Saldo de cada conta até {nomeMes(dem.competencia)}</caption>
                <thead><tr><th scope="col">Conta</th><th scope="col">Débitos</th><th scope="col">Créditos</th><th scope="col">Saldo</th></tr></thead>
                <tbody>
                  {dem.balancete.map((l) => (
                    <tr key={l.codigo} className={l.nivel <= 2 ? 'ctb-grupo' : undefined}>
                      <th scope="row"><span className="ctb-codigo">{l.codigo}</span> {l.nome}</th>
                      <td>{l.debitos ? emReais(l.debitos) : '—'}</td>
                      <td>{l.creditos ? emReais(l.creditos) : '—'}</td>
                      <td>{emReais(l.saldo)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}

      {podeLancar && meses.length > 0 && (
        <section className="perfis-bloco" aria-labelledby="ctb-importar">
          <header className="perfis-faixa"><Icone chave="caixa" /><h2 id="ctb-importar">Escriturar uma competência</h2></header>
          <div className="perfis-conteudo">
            <p>Converte o demonstrativo já publicado em lançamentos, aplicando as correções de classificação. Cada competência entra uma vez só.</p>
            <form action={importarDemonstrativoAcao} className="ctb-form">
              <label htmlFor="competencia">Competência</label>
              <select id="competencia" name="competencia" required>
                {meses.map((m) => <option key={m.competencia} value={m.competencia}>{nomeMes(m.competencia)}</option>)}
              </select>
              <button type="submit" className="ds-botao">Escriturar</button>
            </form>
          </div>
        </section>
      )}
    </div>
  );
}
