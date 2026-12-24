import { comOrganizacao } from '@/src/nucleo/db';
import { permissoesEfetivas } from '@/src/autorizacao/permissoes';
import { obterPool } from '@/src/nucleo/pool';
import { exigirAdministracao } from '@/src/site/sessao';
import { carregarReferencia, listarDemonstrativosPublicados } from '@/src/financeiro/servico';
import { montarPainel } from '@/src/financeiro/painel-tesouraria';
import { contarUnidades } from '@/src/cadastro/servico';
import { ColunasComparadas, IconeKpi, Medidor, Rosca, Tendencia } from '@/src/site/infograficos';
import { PercentualAnimado, ValorAnimado } from '@/src/site/valor-animado';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Tesouraria · Administração' };

const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
const nomeMes = (c: string) => `${MESES[Number(c.slice(5, 7)) - 1]} de ${c.slice(0, 4)}`;
const reaisCurto = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
const CORES = ['#1d392b', '#3f8a5c', '#c9a040', '#3b7bb5', '#8a6fb0', '#c0504d', '#5b8c7d', '#a8763e'];
/** Valor curto para caber no centro de uma rosca: "R$ 491 mil", "R$ 1,2 mi". */
const curto = (v: number) =>
  v >= 1_000_000 ? `R$ ${(v / 1_000_000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mi`
  : v >= 1000 ? `R$ ${Math.round(v / 1000).toLocaleString('pt-BR')} mil`
  : reaisCurto.format(v);

export default async function Pagina() {
  const { ctx } = await exigirAdministracao();
  const pool = obterPool();
  const permissoes = await comOrganizacao(pool, ctx.organizacaoId, (c) => permissoesEfetivas(c, ctx));
  // Mesma restrição da contabilidade: o painel mostra a situação financeira inteira da associação.
  if (!permissoes.has('contabilidade.ver')) {
    return (
      <div className="perfis-tela">
        <p role="alert" className="perfis-aviso">
          Esta área é restrita à tesouraria. Sua conta não tem acesso ao painel financeiro da associação.
        </p>
      </div>
    );
  }

  const [demonstrativos, referencia, unidades] = await Promise.all([
    listarDemonstrativosPublicados(pool, ctx),
    carregarReferencia(pool, ctx),
    contarUnidades(pool, ctx),
  ]);

  if (demonstrativos.length === 0) {
    return (
      <div className="perfis-tela">
        <div className="perfis-titulo"><h1>Tesouraria</h1></div>
        <p className="perfis-aviso">
          Nenhuma competência publicada ainda. O painel se monta assim que o primeiro demonstrativo for publicado em Financeiro.
        </p>
      </div>
    );
  }

  const painel = montarPainel(demonstrativos, referencia.plano, referencia.dePara, unidades);
  const { exercicio, meses, composicao } = painel;
  const ultimo = meses[meses.length - 1]!;
  const cobertura = exercicio.coberturaDaTaxa ?? 0;
  const deficit = exercicio.deficitMensalMedio;
  const periodo = `${nomeMes(meses[0]!.competencia)} a ${nomeMes(ultimo.competencia)}`;

  return (
    <div className="perfis-tela">
      <div className="perfis-titulo">
        <h1>Tesouraria</h1>
        <p>Painel de decisão da tesouraria · {periodo} · {meses.length} {meses.length === 1 ? 'competência' : 'competências'}</p>
      </div>

      <section className="ig-kpis" aria-label="Indicadores da tesouraria">
        <div className="ig-kpi" style={{ ['--ig-cor' as string]: cobertura >= 100 ? '#3f8a5c' : '#c0504d', ['--ig-i' as string]: 0 }}>
          <span className="ig-kpi-topo"><span className="ig-kpi-rotulo">A taxa cobre o custeio?</span><IconeKpi chave="cobertura" /></span>
          <strong className="ig-num"><PercentualAnimado valor={cobertura} /></strong>
          <small>{cobertura >= 100 ? 'A taxa paga o custeio' : 'Falta a taxa pagar o custeio'}</small>
          <Medidor pct={cobertura} rotulo="Cobertura da taxa sobre o custeio" />
        </div>

        <div className="ig-kpi" style={{ ['--ig-cor' as string]: '#1d392b', ['--ig-i' as string]: 1 }}>
          <span className="ig-kpi-topo"><span className="ig-kpi-rotulo">Custo de cada unidade</span><IconeKpi chave="casa" /></span>
          <strong className="ig-num"><ValorAnimado valor={exercicio.custeioPorUnidade ?? 0} /></strong>
          <small>Por mês, entre {unidades} unidades</small>
        </div>

        <div className="ig-kpi" style={{ ['--ig-cor' as string]: '#3b7bb5', ['--ig-i' as string]: 2 }}>
          <span className="ig-kpi-topo"><span className="ig-kpi-rotulo">Taxa arrecadada por unidade</span><IconeKpi chave="moeda" /></span>
          <strong className="ig-num"><ValorAnimado valor={exercicio.taxaPorUnidade ?? 0} /></strong>
          <small>Já líquida do desconto de pontualidade</small>
        </div>

        <div className="ig-kpi" style={{ ['--ig-cor' as string]: deficit >= 0 ? '#3f8a5c' : '#c0504d', ['--ig-i' as string]: 3 }}>
          <span className="ig-kpi-topo"><span className="ig-kpi-rotulo">{deficit >= 0 ? 'Sobra por mês' : 'Falta por mês'}</span><IconeKpi chave="balanca" /></span>
          <strong className="ig-num"><ValorAnimado valor={Math.abs(deficit)} /></strong>
          <small>Média do período · {reaisCurto.format(Math.abs(deficit * meses.length))} acumulados</small>
        </div>

        <div className="ig-kpi" style={{ ['--ig-cor' as string]: '#c9a040', ['--ig-i' as string]: 4 }}>
          <span className="ig-kpi-topo"><span className="ig-kpi-rotulo">Reajuste para equilibrar</span><IconeKpi chave="alerta" /></span>
          <strong className="ig-num">
            {(exercicio.reajusteParaEquilibrio ?? 0) > 0
              ? <PercentualAnimado valor={exercicio.reajusteParaEquilibrio ?? 0} />
              : <span>—</span>}
          </strong>
          <small>
            {(exercicio.reajusteParaEquilibrio ?? 0) > 0
              ? 'Sobre a taxa de hoje, para a taxa pagar o custeio'
              : 'A taxa já paga o custeio'}
          </small>
        </div>
      </section>

      {cobertura < 100 && (
        <section className="perfis-bloco" aria-labelledby="tes-alerta">
          <header className="perfis-faixa"><IconeKpi chave="alerta" /><h2 id="tes-alerta">De onde vem a diferença</h2></header>
          <div className="perfis-conteudo">
            <p>
              A taxa associativa paga <strong>{cobertura.toFixed(1)}%</strong> do custeio. O restante,
              cerca de <strong>{reaisCurto.format(Math.abs(deficit))} por mês</strong>, está sendo coberto
              por outras receitas e pela arrecadação destinada a investimento. Ou seja, dinheiro que entrou
              para construir está pagando conta de luz e folha de pagamento.
            </p>
            <p className="fin-nota">
              Isso importa para a decisão sobre o fundo de investimento: se a arrecadação de investimento
              acabar sem que a taxa seja reajustada, a diferença deixa de ter de onde sair e aparece no caixa
              em poucos meses.
            </p>
          </div>
        </section>
      )}

      <div className="ig-paineis ig-paineis-tesouraria">
        <section className="ig-painel" aria-labelledby="tes-composicao">
          <h3 id="tes-composicao">Em que o dinheiro é gasto</h3>
          <Rosca
            titulo="Composição do custeio no período"
            centro={curto(exercicio.custeio / meses.length)}
            legendaCentro="média/mês"
            formatar={reaisCurto.format}
            fatias={composicao.slice(0, 8).map((c, i) => ({
              rotulo: c.nome,
              valor: Math.round(c.valor),
              cor: CORES[i % CORES.length]!,
            }))}
          />
          <div className="ig-painel-rodape">
            <span>{composicao.length} grupos de despesa no período</span>
          </div>
        </section>

        <section className="ig-painel" aria-labelledby="tes-confronto">
          <h3 id="tes-confronto">Taxa contra custeio, mês a mês</h3>
          <ColunasComparadas
            meses={meses.map((m) => ({ mes: m.competencia, valores: [m.receitaOrdinaria, m.custeio] }))}
            series={[{ rotulo: 'Taxa associativa', cor: '#3b7bb5' }, { rotulo: 'Custeio', cor: '#c0504d' }]}
            formatar={(v) => reaisCurto.format(v)}
          />
          <div className="ig-painel-rodape">
            <span>Quando a coluna vermelha passa da azul, o mês fechou no vermelho</span>
          </div>
        </section>

        <section className="ig-painel" aria-labelledby="tes-cobertura-mes">
          <h3 id="tes-cobertura-mes">Cobertura ao longo do ano</h3>
          <Tendencia
            pontos={meses.map((m) => Math.round(m.coberturaDaTaxa ?? 0))}
            rotulos={meses.map((m) => `${m.competencia.slice(5)}/${m.competencia.slice(2, 4)}`)}
            cor={cobertura >= 100 ? '#3f8a5c' : '#c0504d'}
            base="ajustada"
          />
          <dl className="ctb-linhas">
            <div><dt>Melhor mês</dt><dd>{melhor(meses)}</dd></div>
            <div><dt>Pior mês</dt><dd>{pior(meses)}</dd></div>
            <div><dt>Último apurado</dt><dd>{(ultimo.coberturaDaTaxa ?? 0).toFixed(1)}% · {nomeMes(ultimo.competencia)}</dd></div>
          </dl>
        </section>

        <section className="ig-painel" aria-labelledby="tes-origem">
          <h3 id="tes-origem">De onde vem o dinheiro</h3>
          <Rosca
            titulo="Origem dos recursos no período"
            centro={curto((exercicio.receitaOrdinaria + exercicio.receitaAcessoria + exercicio.recursosDeFundo) / meses.length)}
            legendaCentro="média/mês"
            formatar={reaisCurto.format}
            fatias={[
              { rotulo: 'Taxa associativa', valor: Math.round(exercicio.receitaOrdinaria), cor: '#3b7bb5' },
              { rotulo: 'Fundos e investimento', valor: Math.round(exercicio.recursosDeFundo), cor: '#c9a040' },
              { rotulo: 'Receitas acessórias', valor: Math.round(exercicio.receitaAcessoria), cor: '#5b8c7d' },
            ].filter((f) => f.valor > 0)}
          />
          <div className="ig-painel-rodape">
            <span>Fundos têm destinação definida em assembleia e não deveriam pagar custeio</span>
          </div>
        </section>
      </div>

      <section className="perfis-bloco" aria-labelledby="tes-tabela">
        <header className="perfis-faixa"><IconeKpi chave="fundo" /><h2 id="tes-tabela">Mês a mês</h2></header>
        <div className="perfis-conteudo">
          <div className="ig-tabela-rolavel">
          <table className="ctb-tabela">
            <caption className="sr-only">Taxa, custeio, cobertura e resultado de cada competência</caption>
            <thead>
              <tr>
                <th scope="col">Competência</th>
                <th scope="col">Taxa</th>
                <th scope="col">Custeio</th>
                <th scope="col">Cobertura</th>
                <th scope="col">Resultado</th>
                <th scope="col">Investimento</th>
              </tr>
            </thead>
            <tbody>
              {meses.map((m) => (
                <tr key={m.competencia}>
                  <th scope="row">{nomeMes(m.competencia)}</th>
                  <td>{reaisCurto.format(m.receitaOrdinaria)}</td>
                  <td>{reaisCurto.format(m.custeio)}</td>
                  <td>{(m.coberturaDaTaxa ?? 0).toFixed(1)}%</td>
                  <td>{reaisCurto.format(m.resultadoOperacional)}</td>
                  <td>{m.investimento ? reaisCurto.format(m.investimento) : '—'}</td>
                </tr>
              ))}
              <tr className="ctb-grupo">
                <th scope="row">Período</th>
                <td>{reaisCurto.format(exercicio.receitaOrdinaria)}</td>
                <td>{reaisCurto.format(exercicio.custeio)}</td>
                <td>{cobertura.toFixed(1)}%</td>
                <td>{reaisCurto.format(exercicio.resultadoOperacional)}</td>
                <td>{reaisCurto.format(exercicio.investimento)}</td>
              </tr>
            </tbody>
          </table>
          </div>
          <p className="fin-nota">
            Custeio é o que mantém a associação funcionando. Investimento, financiamento e contas de
            passagem ficam fora da conta de cobertura, porque não se pagam com a taxa do mês.
            O custo por unidade considera as {unidades} unidades cadastradas.
          </p>
        </div>
      </section>
    </div>
  );
}

const melhor = (meses: { competencia: string; coberturaDaTaxa: number | null }[]) => {
  const m = meses.reduce((a, b) => ((b.coberturaDaTaxa ?? 0) > (a.coberturaDaTaxa ?? 0) ? b : a));
  return `${(m.coberturaDaTaxa ?? 0).toFixed(1)}% · ${nomeMes(m.competencia)}`;
};

const pior = (meses: { competencia: string; coberturaDaTaxa: number | null }[]) => {
  const m = meses.reduce((a, b) => ((b.coberturaDaTaxa ?? 0) < (a.coberturaDaTaxa ?? 0) ? b : a));
  return `${(m.coberturaDaTaxa ?? 0).toFixed(1)}% · ${nomeMes(m.competencia)}`;
};
