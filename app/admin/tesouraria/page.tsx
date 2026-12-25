import { comOrganizacao } from '@/src/nucleo/db';
import { permissoesEfetivas } from '@/src/autorizacao/permissoes';
import { obterPool } from '@/src/nucleo/pool';
import { exigirAdministracao } from '@/src/site/sessao';
import { carregarReferencia, listarDemonstrativosPublicados } from '@/src/financeiro/servico';
import { montarPainel } from '@/src/financeiro/painel-tesouraria';
import { contarUnidades } from '@/src/cadastro/servico';
import { carregarCaixa } from '@/src/financeiro/caixa-servico';
import { BarrasRotuladas, ColunasComparadas, ColunasDeValor, IconeKpi, Medidor, Tendencia } from '@/src/site/infograficos';
import { PercentualAnimado, ValorAnimado } from '@/src/site/valor-animado';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Radar financeiro · Administração' };

const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
const nomeMes = (c: string) => `${MESES[Number(c.slice(5, 7)) - 1]} de ${c.slice(0, 4)}`;
const reaisCurto = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
const CORES = ['#1d392b', '#3f8a5c', '#c9a040', '#3b7bb5', '#8a6fb0', '#c0504d', '#5b8c7d', '#a8763e'];
/** Valor curto para caber no centro de uma rosca: "R$ 491 mil", "R$ 1,2 mi". */
/** Resultado negativo em vermelho, positivo em azul. Zero fica neutro. */
const corDoResultado = (v: number) => (v < 0 ? 'ctb-negativo' : v > 0 ? 'ctb-positivo' : undefined);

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

  const [demonstrativos, referencia, unidades, caixa] = await Promise.all([
    listarDemonstrativosPublicados(pool, ctx),
    carregarReferencia(pool, ctx),
    contarUnidades(pool, ctx),
    // O caixa é outra pergunta e pode não estar carregado ainda.
    permissoes.has('caixa.ver')
      ? carregarCaixa(pool, ctx, { exercicio: new Date().getUTCFullYear() }).catch(() => null)
      : Promise.resolve(null),
  ]);

  if (demonstrativos.length === 0) {
    return (
      <div className="perfis-tela">
        <div className="perfis-titulo"><h1>Radar financeiro</h1></div>
        <p className="perfis-aviso">
          Nenhuma competência publicada ainda. O painel se monta assim que o primeiro demonstrativo for publicado em Financeiro.
        </p>
      </div>
    );
  }

  const painel = montarPainel(demonstrativos, referencia.plano, referencia.dePara, unidades);
  const { exercicio, meses, composicao } = painel;
  const ultimo = meses[meses.length - 1]!;
  const cobertura = exercicio.cobertura ?? 0;
  // O espelho da cobertura: o que cabe numa barra que vai de zero a toda a receita.
  const consumo = exercicio.consumoDaReceita ?? 0;
  const precisaReajuste = (exercicio.reajusteParaEquilibrio ?? 0) > 0;
  // Quanto o custeio ainda pode crescer antes de passar da arrecadação.
  const folga = consumo > 0 ? (100 / consumo) * 100 - 100 : 0;
  // A mesma conta em reais: o que a unidade paga menos o que ela custa.
  const diferenca = exercicio.diferencaPorUnidade ?? 0;
  const deficit = exercicio.deficitMensalMedio;
  const periodo = `${nomeMes(meses[0]!.competencia)} a ${nomeMes(ultimo.competencia)}`;

  return (
    <div className="perfis-tela">
      <div className="perfis-titulo">
        <h1>Radar financeiro</h1>
        <p>Leitura de gestão da associação · {periodo} · {meses.length} {meses.length === 1 ? 'competência' : 'competências'}</p>
      </div>

      <section className="ig-kpis" aria-label="Indicadores da tesouraria">
        <div className="ig-kpi" style={{ ['--ig-cor' as string]: cobertura >= 100 ? '#3f8a5c' : '#c0504d', ['--ig-i' as string]: 0 }}>
          <span className="ig-kpi-topo"><span className="ig-kpi-rotulo">Quanto da arrecadação a operação consome</span><IconeKpi chave="cobertura" /></span>
          <strong className="ig-num"><PercentualAnimado valor={consumo} /></strong>
          <small>
            {consumo <= 100
              ? `Sobram ${(100 - consumo).toFixed(1).replace('.', ',')}% do que entra`
              : `Falta ${(consumo - 100).toFixed(1).replace('.', ',')}% para fechar`} · realizado
          </small>
          <Medidor pct={consumo} rotulo="Parte da arrecadação consumida pelo custeio" />
        </div>

        {/* Custo, pagamento e diferença são a mesma conta repartida em três:
            750 mais 21 dá 771. Juntos num gráfico, a relação entre eles se vê
            de uma vez, em vez de o leitor ter de fazer a subtração. */}
        <div className="ig-kpi ig-kpi-largo" style={{ ['--ig-cor' as string]: '#3b7bb5', ['--ig-i' as string]: 1 }}>
          <span className="ig-kpi-topo"><span className="ig-kpi-rotulo">Cada unidade, por mês</span><IconeKpi chave="casa" /></span>
          <ColunasDeValor
            titulo="O que a unidade custa e o que ela paga"
            formatar={reaisCurto.format}
            colunas={[
              { rotulo: 'Custa', valor: Math.round(exercicio.custeioPorUnidade ?? 0), cor: '#1d392b' },
              { rotulo: 'Paga', valor: Math.round(exercicio.taxaPorUnidade ?? 0), cor: '#3b7bb5' },
            ]}
            diferenca={{
              rotulo: diferenca >= 0 ? 'Sobram' : 'Faltam',
              valor: diferenca,
              positiva: diferenca >= 0,
            }}
          />
          <small>Entre {unidades} unidades · taxa e investimento, líquidos do desconto</small>
        </div>

        <div className="ig-kpi" style={{ ['--ig-cor' as string]: deficit >= 0 ? '#3f8a5c' : '#c0504d', ['--ig-i' as string]: 3 }}>
          <span className="ig-kpi-topo"><span className="ig-kpi-rotulo">{deficit >= 0 ? 'Sobra por mês' : 'Falta por mês'}</span><IconeKpi chave="balanca" /></span>
          <strong className="ig-num"><ValorAnimado valor={Math.abs(deficit)} /></strong>
          <small>Média do período · {reaisCurto.format(Math.abs(deficit * meses.length))} acumulados</small>
        </div>

        {/* Quando falta, o cartão diz quanto reajustar. Quando sobra, a pergunta
            vira outra: quanto o custeio pode subir antes de faltar. Um traço no
            lugar do número não respondia nenhuma das duas. */}
        {precisaReajuste ? (
          <div className="ig-kpi" style={{ ['--ig-cor' as string]: '#c9a040', ['--ig-i' as string]: 4 }}>
            <span className="ig-kpi-topo"><span className="ig-kpi-rotulo">Falta na taxa de cada unidade</span><IconeKpi chave="alerta" /></span>
            <strong className="ig-num"><ValorAnimado valor={Math.abs(diferenca)} /></strong>
            <small>
              Por mês, para cobrir a operação · {(exercicio.reajusteParaEquilibrio ?? 0).toFixed(1).replace('.', ',')}% de reajuste
            </small>
          </div>
        ) : (
          <div className="ig-kpi" style={{ ['--ig-cor' as string]: '#3f8a5c', ['--ig-i' as string]: 4 }}>
            <span className="ig-kpi-topo"><span className="ig-kpi-rotulo">Folga antes de faltar</span><IconeKpi chave="balanca" /></span>
            <strong className="ig-num"><PercentualAnimado valor={folga} /></strong>
            <small>O custeio pode subir isso sem reajustar a taxa</small>
          </div>
        )}
      </section>

      {cobertura >= 100 && (
        <section className="perfis-bloco" aria-labelledby="tes-folga">
          <header className="perfis-faixa"><IconeKpi chave="balanca" /><h2 id="tes-folga">Como a conta fecha</h2></header>
          <div className="perfis-conteudo">
            <p>
              A taxa associativa e a verba de investimento, somadas, pagam <strong>{cobertura.toFixed(1)}%</strong> do
              custeio, com sobra de cerca de <strong>{reaisCurto.format(Math.abs(deficit))} por mês</strong>.
              As receitas extraordinárias e o fundo de reserva ficam por cima disso.
            </p>
            <p className="fin-nota">
              A cobertura é do realizado: um gasto grande que não se repete derruba o mês em que caiu,
              sem dizer nada sobre o ano seguinte. Para dimensionar a taxa, o orçamento tira esses itens
              da base.
            </p>
          </div>
        </section>
      )}

      {cobertura < 100 && (
        <section className="perfis-bloco" aria-labelledby="tes-alerta">
          <header className="perfis-faixa"><IconeKpi chave="alerta" /><h2 id="tes-alerta">De onde vem a diferença</h2></header>
          <div className="perfis-conteudo">
            <p>
              A taxa associativa e a verba de investimento, somadas, pagam <strong>{cobertura.toFixed(1)}%</strong> do
              custeio. O restante, cerca de <strong>{reaisCurto.format(Math.abs(deficit))} por mês</strong>, vem
              de receitas que não estão previstas: juros, taxa de uso do Golden Gourmet, rendimento de
              aplicação, ressarcimento.
            </p>
            <p className="fin-nota">
              Receita extraordinária paga conta no mês em que aparece, mas não se pode contar com ela
              para dimensionar a operação do ano. É isso que o reajuste ao lado corrige.
            </p>
          </div>
        </section>
      )}

      <div className="ig-paineis ig-paineis-tesouraria">
        <section className="ig-painel" aria-labelledby="tes-composicao">
          <h3 id="tes-composicao">Em que o dinheiro é gasto</h3>
          <BarrasRotuladas
            titulo="Composição do custeio no período"
            formatar={reaisCurto.format}
            fatias={composicao.map((c, i) => ({
              rotulo: c.nome,
              valor: Math.round(c.valor),
              cor: CORES[i % CORES.length]!,
            }))}
          />
          <div className="ig-painel-rodape">
            {/* Os valores são a soma do período, não a média: dizer qual é evita
                que alguém os compare com o custo mensal por unidade. */}
            <span>
              {composicao.length} grupos · total de {meses.length} meses, {reaisCurto.format(Math.round(exercicio.custeio))}
            </span>
          </div>
        </section>

        <section className="ig-painel" aria-labelledby="tes-confronto">
          <h3 id="tes-confronto">Taxa contra custeio, mês a mês</h3>
          <ColunasComparadas
            meses={meses.map((m) => ({ mes: m.competencia, valores: [m.receitaUnificada, m.custeio] }))}
            series={[{ rotulo: 'Taxa + investimento', cor: '#3b7bb5' }, { rotulo: 'Custeio', cor: '#c0504d' }]}
            formatar={(v) => reaisCurto.format(v)}
          />
          <div className="ig-painel-rodape">
            <span>Quando a coluna vermelha passa da azul, o mês fechou no vermelho</span>
          </div>
        </section>

        <section className="ig-painel" aria-labelledby="tes-cobertura-mes">
          <h3 id="tes-cobertura-mes">Cobertura ao longo do ano</h3>
          <Tendencia
            pontos={meses.map((m) => Math.round(m.cobertura ?? 0))}
            rotulos={meses.map((m) => `${m.competencia.slice(5)}/${m.competencia.slice(2, 4)}`)}
            cor={cobertura >= 100 ? '#3f8a5c' : '#c0504d'}
            base="ajustada"
          />
          <dl className="ctb-linhas">
            <div><dt>Melhor mês</dt><dd>{melhor(meses)}</dd></div>
            <div><dt>Pior mês</dt><dd>{pior(meses)}</dd></div>
            <div><dt>Último apurado</dt><dd>{(ultimo.cobertura ?? 0).toFixed(1)}% · {nomeMes(ultimo.competencia)}</dd></div>
          </dl>
        </section>

        <section className="ig-painel" aria-labelledby="tes-origem">
          <h3 id="tes-origem">De onde vem o dinheiro</h3>
          <BarrasRotuladas
            titulo="Origem dos recursos no período"
            formatar={reaisCurto.format}
            fatias={[
              { rotulo: 'Taxa associativa', valor: Math.round(exercicio.receitaOrdinaria), cor: '#3b7bb5' },
              { rotulo: 'Verba de investimento', valor: Math.round(exercicio.verbaInvestimento), cor: '#3f8a5c' },
              { rotulo: 'Receitas extraordinárias', valor: Math.round(exercicio.receitaExtraordinaria), cor: '#5b8c7d' },
              { rotulo: 'Fundo de reserva', valor: Math.round(exercicio.fundoDeReserva), cor: '#c9a040' },
            ].filter((f) => f.valor > 0)}
          />
          <div className="ig-painel-rodape">
            <span>
              Total de {meses.length} meses,{' '}
              {reaisCurto.format(
                Math.round(exercicio.receitaUnificada + exercicio.receitaExtraordinaria + exercicio.fundoDeReserva),
              )}
              {' '}· o fundo de reserva tem destinação do estatuto e fica fora da conta de custeio
            </span>
          </div>
        </section>
      </div>

      {caixa && (
        <section className="perfis-bloco" aria-labelledby="tes-caixa">
          <header className="perfis-faixa">
            <IconeKpi chave="moeda" />
            <h2 id="tes-caixa">Quando o dinheiro anda</h2>
          </header>
          <div className="perfis-conteudo">
            <p className="ctb-nota-bloco">
              Os números acima são de competência: dizem se a taxa cobre o custeio. Os de
              baixo são de caixa: dizem se o dinheiro está na conta quando a despesa vence.
              Uma compra parcelada entra inteira na competência e sai do caixa aos poucos.
            </p>
            <dl className="ctb-linhas">
              <div>
                <dt>Saldo em conta</dt>
                <dd className={caixa.saldoAtual < 0 ? 'ctb-alerta' : undefined}>
                  {reaisCurto.format(caixa.saldoAtual)}
                </dd>
              </div>
              <div>
                <dt>Já comprometido</dt>
                <dd>{caixa.aPagar === 0 ? 'nada em aberto' : reaisCurto.format(caixa.aPagar)}</dd>
              </div>
              <div>
                <dt>Sobra livre</dt>
                <dd className={caixa.saldoLivre < 0 ? 'ctb-alerta' : undefined}>
                  {reaisCurto.format(caixa.saldoLivre)}
                </dd>
              </div>
              <div>
                <dt>Saída média por mês</dt>
                <dd>{reaisCurto.format(caixa.saidaMensalMedia)}</dd>
              </div>
              {caixa.mesesDeFolga !== null && (
                <div>
                  <dt>Folga no ritmo atual</dt>
                  <dd className={caixa.mesesDeFolga < 1 ? 'ctb-alerta' : undefined}>
                    {caixa.mesesDeFolga < 0.05
                      ? 'nenhuma'
                      : `${caixa.mesesDeFolga.toFixed(1).replace('.', ',')} ${caixa.mesesDeFolga < 2 ? 'mês' : 'meses'}`}
                  </dd>
                </div>
              )}
            </dl>

            {caixa.piorTrimestre && caixa.piorTrimestre.resultado < 0 && (
              <p className="ctb-nota-bloco">
                O trimestre que mais consumiu caixa foi {nomeMes(caixa.piorTrimestre.de)} a{' '}
                {nomeMes(caixa.piorTrimestre.ate)}, com {reaisCurto.format(Math.abs(caixa.piorTrimestre.resultado))}{' '}
                a menos. Vale olhar o que se concentrou aí antes de repetir o calendário no ano seguinte.
              </p>
            )}

            <div className="ig-tabela-rolavel">
              <table className="ctb-tabela">
                <caption className="ctb-legenda">Entradas e saídas da conta corrente, mês a mês</caption>
                <thead>
                  <tr>
                    <th scope="col">Mês</th>
                    <th scope="col">Entrou</th>
                    <th scope="col">Saiu</th>
                    <th scope="col">Resultado</th>
                    <th scope="col">Saldo</th>
                  </tr>
                </thead>
                <tbody>
                  {caixa.meses.map((m) => (
                    <tr key={m.competencia}>
                      <th scope="row">{nomeMes(m.competencia)}</th>
                      <td>{reaisCurto.format(m.entradas)}</td>
                      <td>{reaisCurto.format(m.saidas)}</td>
                      <td className={corDoResultado(m.resultado)}>
                        {reaisCurto.format(m.resultado)}
                      </td>
                      <td className={m.saldo < 0 ? 'ctb-alerta' : undefined}>
                        {reaisCurto.format(m.saldo)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}

      <section className="perfis-bloco" aria-labelledby="tes-tabela">
        <header className="perfis-faixa"><IconeKpi chave="fundo" /><h2 id="tes-tabela">Mês a mês</h2></header>
        <div className="perfis-conteudo">
          <div className="ig-tabela-rolavel">
          <table className="ctb-tabela">
            <caption className="sr-only">Taxa, custeio, cobertura e resultado de cada competência</caption>
            <thead>
              <tr>
                <th scope="col">Competência</th>
                <th scope="col">Taxa + invest.</th>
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
                  <td>{reaisCurto.format(m.receitaUnificada)}</td>
                  <td>{reaisCurto.format(m.custeio)}</td>
                  <td>{(m.cobertura ?? 0).toFixed(1)}%</td>
                  <td className={corDoResultado(m.resultadoOperacional)}>
                    {reaisCurto.format(m.resultadoOperacional)}
                  </td>
                  <td>{m.investimento ? reaisCurto.format(m.investimento) : '—'}</td>
                </tr>
              ))}
              <tr className="ctb-grupo">
                <th scope="row">Período</th>
                <td>{reaisCurto.format(exercicio.receitaUnificada)}</td>
                <td>{reaisCurto.format(exercicio.custeio)}</td>
                <td>{cobertura.toFixed(1)}%</td>
                <td className={corDoResultado(exercicio.resultadoOperacional)}>
                  {reaisCurto.format(exercicio.resultadoOperacional)}
                </td>
                <td>{reaisCurto.format(exercicio.investimento)}</td>
              </tr>
            </tbody>
          </table>
          </div>
          <p className="fin-nota">
            Este painel é a leitura de gestão da associação, feita sob medida para o Golden Park. A
            prestação de contas oficial continua sendo a que a administradora emite, no plano de contas
            padrão que ela usa para os condomínios que atende. Os dois partem dos mesmos lançamentos.
          </p>
          <p className="fin-nota">
            A arrecadação soma a taxa associativa e a verba de investimento: é o que o morador paga
            para a associação operar. O fundo de reserva fica fora, porque o estatuto lhe dá destinação
            própria, e a taxa extraordinária também, porque pertence ao projeto que a aprovou.
            Custeio é o que mantém a associação funcionando; compra de patrimônio e financiamento ficam
            fora dele. O custo por unidade considera as {unidades} unidades cadastradas.
          </p>
        </div>
      </section>
    </div>
  );
}

const melhor = (meses: { competencia: string; cobertura: number | null }[]) => {
  const m = meses.reduce((a, b) => ((b.cobertura ?? 0) > (a.cobertura ?? 0) ? b : a));
  return `${(m.cobertura ?? 0).toFixed(1)}% · ${nomeMes(m.competencia)}`;
};

const pior = (meses: { competencia: string; cobertura: number | null }[]) => {
  const m = meses.reduce((a, b) => ((b.cobertura ?? 0) < (a.cobertura ?? 0) ? b : a));
  return `${(m.cobertura ?? 0).toFixed(1)}% · ${nomeMes(m.competencia)}`;
};
