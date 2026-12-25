import { comOrganizacao } from '@/src/nucleo/db';
import { permissoesEfetivas } from '@/src/autorizacao/permissoes';
import { obterPool } from '@/src/nucleo/pool';
import { exigirAdministracao } from '@/src/site/sessao';
import { carregarReferencia, listarDemonstrativosPublicados } from '@/src/financeiro/servico';
import { escolherRecorte, montarPainel } from '@/src/financeiro/painel-tesouraria';
import { contarUnidades } from '@/src/cadastro/servico';
import { carregarCaixa } from '@/src/financeiro/caixa-servico';
import { listarBoletos } from '@/src/financeiro/boleto-servico';
import { medirAdesao, somarAdesoes, valoresDoBoleto } from '@/src/financeiro/boleto';
import { pct } from '@/src/financeiro/formato';
import { ColunasDeValor } from '@/src/site/infograficos';
import { BarraParada, BarraQueAbre, BarraValor, ColunasDoMes, LinhaDoTempo } from '@/src/site/radar';
import { SeletorPeriodo } from '@/src/site/seletor-periodo';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Radar financeiro · Administração' };

const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
const CURTOS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const nomeMes = (c: string) => `${MESES[Number(c.slice(5, 7)) - 1]} de ${c.slice(0, 4)}`;
const curto = (c: string) => CURTOS[Number(c.slice(5, 7)) - 1]!;
const reaisCurto = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
const reais = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

/** Cores dos grupos de despesa, na ordem em que eles aparecem. */
const CORES_GRUPO = [
  'var(--rf-ouro)', 'var(--rf-verde)', 'var(--rf-azul)', 'var(--rf-oliva)',
  'var(--rf-ouro)', 'var(--rf-verde)', 'var(--rf-azul)', 'var(--rf-oliva)', 'var(--rf-ouro)',
];
/** Resultado negativo em vermelho, positivo em azul. Zero fica neutro. */
const corDoResultado = (v: number) => (v < 0 ? 'rf-menos' : v > 0 ? 'rf-mais' : undefined);
/**
 * O consumo se lê ao contrário do resultado: abaixo de 100 sobrou dinheiro, e é
 * essa leitura que ganha o azul. Exatamente 100 não é nem uma coisa nem outra.
 */
const corDoConsumo = (v: number | null) =>
  v === null || v === 100 ? undefined : v < 100 ? 'rf-mais' : 'rf-menos';

export default async function Pagina({ searchParams }: { searchParams: Promise<{ mes?: string }> }) {
  const { ctx } = await exigirAdministracao();
  const { mes: mesPedido } = await searchParams;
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

  const [demonstrativos, referencia, unidades, caixa, boletos] = await Promise.all([
    listarDemonstrativosPublicados(pool, ctx),
    carregarReferencia(pool, ctx),
    contarUnidades(pool, ctx),
    // O caixa é outra pergunta e pode não estar carregado ainda.
    permissoes.has('caixa.ver')
      ? carregarCaixa(pool, ctx, { exercicio: new Date().getUTCFullYear() }).catch(() => null)
      : Promise.resolve(null),
    // Os valores do boleto podem não estar cadastrados ainda: sem eles o painel
    // mostra o que sempre mostrou, sem a leitura de quem pagou.
    listarBoletos(pool, ctx).catch(() => []),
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

  // O recorte escolhido no cabeçalho. Um mês que não existe volta a ser o período
  // inteiro, em vez de dar tela vazia: um link velho não deve virar erro.
  const publicados = demonstrativos.map((d) => d.competencia);
  const mesEscolhido = escolherRecorte(publicados, mesPedido);
  const recorte = mesEscolhido ? demonstrativos.filter((d) => d.competencia === mesEscolhido) : demonstrativos;

  const painel = montarPainel(recorte, referencia.plano, referencia.dePara, unidades);
  const { exercicio, meses, composicao } = painel;
  const ultimo = meses[meses.length - 1]!;
  // Quanto da arrecadação a operação come. A tela inteira fala nesta medida, e
  // não na cobertura, que é a inversa: 88% de cobertura e 114% de consumo são o
  // mesmo mês, e ler os dois lado a lado confunde mais do que informa.
  const consumo = exercicio.consumoDaReceita ?? 0;
  const precisaReajuste = (exercicio.reajusteParaEquilibrio ?? 0) > 0;
  // Quanto o custeio ainda pode crescer antes de passar da arrecadação.
  const folga = consumo > 0 ? (100 / consumo) * 100 - 100 : 0;
  // A mesma conta em reais: o que a unidade paga menos o que ela custa.
  const diferenca = exercicio.diferencaPorUnidade ?? 0;
  const deficit = exercicio.deficitMensalMedio;
  const todoOPeriodo = publicados.length === 1
    ? nomeMes(publicados[0]!)
    : `${curto(publicados[0]!)}–${curto(publicados[publicados.length - 1]!)} de ${publicados[publicados.length - 1]!.slice(0, 4)}`;
  // Tudo o que entrou no recorte. O aporte entra aqui: fica fora do custeio, por
  // pertencer ao projeto que o aprovou, mas é dinheiro arrecadado — sem ele a
  // origem dos recursos não fecha com o que entrou na conta.
  const arrecadado =
    exercicio.receitaUnificada + exercicio.receitaExtraordinaria + exercicio.fundoDeReserva + exercicio.aporte;
  // Com um mês só, "no período" e "por mês" dizem a mesma coisa: os textos mudam
  // para não repetir o mesmo número com dois nomes.
  const umMes = meses.length === 1;
  const janela = umMes ? 'no mês' : 'no período';
  const maiorGrupo = composicao[0];
  const pessoalEEncargos = composicao.slice(0, 2).reduce((t, g) => t + g.participacao, 0);

  const origens = [
    { nome: 'Taxa associativa', valor: exercicio.receitaOrdinaria, cor: 'var(--rf-ouro)' },
    { nome: 'Verba de investimento', valor: exercicio.verbaInvestimento, cor: 'var(--rf-verde)' },
    { nome: 'Aporte de obra', valor: exercicio.aporte, cor: 'var(--rf-azul)' },
    { nome: 'Receitas extraordinárias', valor: exercicio.receitaExtraordinaria, cor: 'var(--rf-oliva)' },
    { nome: 'Fundo de reserva', valor: exercicio.fundoDeReserva, cor: 'var(--rf-vermelho)' },
  ].filter((o) => o.valor > 0);

  // O boleto de cada competência do recorte, e o que ele diz sobre quem pagou.
  const porCompetencia = new Map(boletos.map((b) => [b.competencia, b]));
  const adesoes = meses
    .map((m) => {
      const b = porCompetencia.get(m.competencia);
      return b ? medirAdesao(b, m.verbas, unidades) : null;
    })
    .filter((a) => a !== null);
  // O boleto do mês mais recente do recorte que esteja cadastrado.
  const boletoAtual = [...meses].reverse().map((m) => porCompetencia.get(m.competencia)).find((b) => b);
  const valores = boletoAtual ? valoresDoBoleto(boletoAtual) : null;
  const inadimplenciaMedia = adesoes.length
    ? adesoes.reduce((s, a) => s + a.inadimplencia, 0) / adesoes.length
    : 0;
  // A adesão do recorte inteiro, para o cartão acompanhar o seletor do cabeçalho.
  const adesaoDoRecorte = somarAdesoes(adesoes, unidades);

  // Medidos pelo consumo, como o resto da tela: o melhor mês é o que menos comeu.
  const consumoDe = (m: { consumoDaReceita: number | null }) => m.consumoDaReceita ?? 0;
  const melhorMes = meses.reduce((a, b) => (consumoDe(b) < consumoDe(a) ? b : a));
  const piorMes = meses.reduce((a, b) => (consumoDe(b) > consumoDe(a) ? b : a));
  const maiorCusteio = Math.max(1, ...composicao.map((g) => g.valor));

  return (
    <div className="perfis-tela">
      <div className="rf">
        <header className="rf-topo">
          <div className="rf-marca">
            <i aria-hidden="true" />
            <div>
              <small>Associação Golden Park</small>
              <h1>Radar financeiro</h1>
            </div>
          </div>
          <div className="rf-etiquetas">
            <SeletorPeriodo
              meses={[...publicados].reverse().map((c) => ({ valor: c, rotulo: nomeMes(c) }))}
              atual={mesEscolhido}
              rotulo={`Todo o período (${todoOPeriodo})`}
            />
            <span className="rf-etiqueta">Unidades · <b>{unidades}</b></span>
            <span className="rf-etiqueta">Regime · <b>competência</b></span>
          </div>
        </header>

        <section className="rf-kpis" aria-label="Indicadores da tesouraria">
          <div className="rf-kpi">
            <span>Receita {janela}</span>
            <strong>{reaisCurto.format(exercicio.receitaUnificada)}</strong>
            <small>taxa + verba de investimento</small>
          </div>
          <div className="rf-kpi">
            <span>Custeio</span>
            <strong>{reaisCurto.format(exercicio.custeio)}</strong>
            <small>{umMes ? nomeMes(ultimo.competencia) : `${reaisCurto.format(exercicio.custeio / meses.length)} por mês`}</small>
          </div>
          <div className={`rf-kpi ${consumo > 100 ? 'rf-atencao' : 'rf-ok'}`}>
            <span>Consumo da receita</span>
            <strong>{pct(consumo)}</strong>
            <small>
              {consumo <= 100 ? `sobram ${pct(100 - consumo)} do que entra` : `falta ${pct(consumo - 100)} para fechar`}
            </small>
          </div>
          <div className={`rf-kpi ${deficit >= 0 ? 'rf-ok' : 'rf-atencao'}`}>
            <span>{deficit >= 0 ? `Sobra ${janela}` : `Falta ${janela}`}</span>
            <strong>{reaisCurto.format(Math.abs(deficit * meses.length))}</strong>
            <small>{umMes ? nomeMes(ultimo.competencia) : `${reaisCurto.format(Math.abs(deficit))} por mês`}</small>
          </div>
          {/* Com o boleto cadastrado, o cartão mostra o que a unidade recebe para
              pagar. Sem ele, o que resta é a média de arrecadação — que não é
              boleto de ninguém, e o rodapé diz isso. */}
          {valores ? (
            <div className="rf-kpi rf-neutro">
              <span>Boleto da unidade</span>
              <strong>{reais.format(valores.cheio)}</strong>
              <small>{reais.format(valores.comDesconto)} pagando até o vencimento</small>
            </div>
          ) : (
            <div className="rf-kpi rf-neutro">
              <span>Arrecadado por unidade</span>
              <strong>{reais.format(exercicio.taxaPorUnidade ?? 0)}</strong>
              <small>média do que entra · custa {reais.format(exercicio.custeioPorUnidade ?? 0)}</small>
            </div>
          )}

          {/* O cartão acompanha o recorte do cabeçalho. Mostrando só o último mês
              ele contradizia o seletor: com o ano inteiro escolhido, dava a taxa
              de outubro. O percentual vem na frente porque é o que se compara
              entre meses; a contagem de unidades depende do total cadastrado. */}
          {adesaoDoRecorte && (
            <div className="rf-kpi rf-aviso">
              <span>{umMes ? 'Inadimplência do mês' : 'Inadimplência no período'}</span>
              <strong>{pct(adesaoDoRecorte.inadimplencia)}</strong>
              <small>
                {umMes
                  ? `${adesaoDoRecorte.inadimplentes} de ${unidades} não pagaram`
                  : `${adesaoDoRecorte.inadimplentes} boletos em aberto · ${adesaoDoRecorte.pagantes} pagos por mês, de ${unidades}`}
              </small>
            </div>
          )}
        </section>

        <div className="rf-grade">
          <section className="rf-painel" aria-labelledby="rf-confronto">
            <h2 id="rf-confronto">
              {umMes ? 'Receita e custeio do mês' : 'Receita e custeio, mês a mês'}{' '}
              <small>o número acima é quanto da receita o mês consumiu</small>
            </h2>
            <ColunasDoMes
              titulo="Receita e custeio de cada competência, com o consumo da receita"
              meses={meses.map((m) => ({
                rotulo: curto(m.competencia),
                receita: m.receitaUnificada,
                custeio: m.custeio,
                consumo: m.consumoDaReceita,
              }))}
            />
            <div className="rf-legenda">
              <span><i style={{ background: 'var(--rf-verde)' }} />Receita (taxa + investimento)</span>
              <span><i style={{ background: 'var(--rf-ouro)' }} />Custeio coberto</span>
              <span><i style={{ background: 'var(--rf-vermelho)' }} />Custeio acima da receita</span>
            </div>
            <p className="rf-nota">
              O consumo é do realizado: um gasto grande que não se repete estoura o mês em que caiu, sem
              dizer nada sobre o ano seguinte. Para dimensionar a taxa, o orçamento tira esses itens da base.
            </p>
          </section>

          <section className="rf-painel" aria-labelledby="rf-origem">
            <h2 id="rf-origem">De onde vem o dinheiro <small>{reaisCurto.format(arrecadado)}</small></h2>
            {origens.map((o) => (
              <BarraValor
                key={o.nome}
                nome={o.nome}
                valor={o.valor}
                participacao={(o.valor / arrecadado) * 100}
                casas={0}
                cor={o.cor}
                formatar={reaisCurto.format}
              />
            ))}
            <p className="rf-nota">
              {umMes ? nomeMes(ultimo.competencia) : `Total de ${meses.length} meses`}. O fundo de reserva tem
              destinação do estatuto e o aporte pertence à obra que a assembleia aprovou: os dois entram na
              conta, mas nenhum deles paga custeio.
            </p>
          </section>
        </div>

        <div className="rf-grade rf-grade-tres">
          <section className="rf-painel rf-largo" aria-labelledby="rf-composicao">
            <h2 id="rf-composicao">Em que o dinheiro é gasto <small>soma do período</small></h2>
            {composicao.map((g, i) => (
              <BarraQueAbre
                key={g.nome}
                nome={g.nome}
                valor={g.valor}
                participacao={g.participacao}
                maior={maiorCusteio}
                cor={CORES_GRUPO[i % CORES_GRUPO.length]!}
                formatar={reaisCurto.format}
              >
                {g.contas.map((c) => {
                  // A conta também vira barra, medida contra a maior do grupo:
                  // dentro de "Pessoal", o que se compara são as contas entre si,
                  // não cada uma com o custeio inteiro.
                  const barra = {
                    nome: c.nome,
                    codigo: c.codigo,
                    valor: c.valor,
                    participacao: g.valor > 0 ? (c.valor / g.valor) * 100 : 0,
                    maior: Math.max(1, ...g.contas.map((x) => x.valor)),
                    cor: CORES_GRUPO[i % CORES_GRUPO.length]!,
                    formatar: reaisCurto.format,
                  };
                  // Um lançamento só, com o mesmo nome da conta, não é detalhe:
                  // abrir mostraria a linha de cima outra vez.
                  const temDetalhe = c.lancamentos.length > 1 || c.lancamentos[0]?.nome !== c.nome;
                  if (!temDetalhe) return <BarraParada key={c.codigo} nivel={2} {...barra} />;
                  return (
                    <BarraQueAbre key={c.codigo} nivel={2} {...barra}>
                      {c.lancamentos.map((l) => (
                        <div key={l.nome} className="rf-lanc">
                          <span>{l.nome}</span>
                          <b>{reaisCurto.format(l.valor)}</b>
                        </div>
                      ))}
                    </BarraQueAbre>
                  );
                })}
              </BarraQueAbre>
            ))}
            <p className="rf-nota">
              {composicao.length} grupos · {reaisCurto.format(exercicio.custeio)}{' '}
              {umMes ? `em ${nomeMes(ultimo.competencia)}` : `em ${meses.length} meses, somados`}.
              Clique num grupo para ver as contas dentro dele e os lançamentos como a
              administradora os escreve.
            </p>
          </section>

          {/* Custo, pagamento e diferença são a mesma conta repartida em três:
              750 mais 21 dá 771. Juntos num gráfico, a relação entre eles se vê
              de uma vez, em vez de o leitor ter de fazer a subtração. */}
          <section className="rf-painel" aria-labelledby="rf-unidade">
            <h2 id="rf-unidade">
              Cada unidade, por mês
              {valores && <small>boleto de {nomeMes(boletoAtual!.competencia)}</small>}
            </h2>
            {valores && (
              <dl className="rf-lista rf-lista-boleto">
                <div><dt>Taxa associativa</dt><dd>{reais.format(boletoAtual!.taxa)}</dd></div>
                <div><dt>Verba de investimento</dt><dd>{reais.format(boletoAtual!.investimento)}</dd></div>
                <div><dt>Fundo de reserva</dt><dd>{reais.format(boletoAtual!.fundoReserva)}</dd></div>
                {boletoAtual!.aporte > 0 && (
                  <div><dt>Aporte de obra</dt><dd>{reais.format(boletoAtual!.aporte)}</dd></div>
                )}
                <div>
                  <dt>Desconto de pontualidade</dt>
                  <dd className="rf-mais">− {reais.format(boletoAtual!.descontoPontualidade)}</dd>
                </div>
              </dl>
            )}
            <ColunasDeValor
              titulo="O que a unidade custa e o que ela paga"
              formatar={reaisCurto.format}
              /* O que entra vem primeiro, o que sai depois: é a ordem em que se lê a conta. */
              colunas={[
                { rotulo: 'Paga', valor: Math.round(exercicio.taxaPorUnidade ?? 0), cor: 'var(--rf-verde)' },
                { rotulo: 'Custa', valor: Math.round(exercicio.custeioPorUnidade ?? 0), cor: 'var(--rf-ouro)' },
              ]}
              diferenca={{ rotulo: diferenca >= 0 ? 'Sobram' : 'Faltam', valor: diferenca, positiva: diferenca >= 0 }}
            />
            <p className="rf-nota">
              As colunas são de arrecadação: o que entrou de taxa e investimento, líquido do desconto,
              dividido pelas {unidades} unidades cadastradas. Fica acima do boleto de quem paga pontual,
              porque recolhe atrasados de meses anteriores e quem perdeu o desconto.
            </p>
          </section>
        </div>

        {adesoes.length > 0 && (
          <div className="rf-grade" style={{ gridTemplateColumns: '1fr' }}>
            <section className="rf-painel" aria-labelledby="rf-adesao">
              <h2 id="rf-adesao">
                Quem pagou <small>derivado do boleto, não cadastrado unidade a unidade</small>
              </h2>
              {adesoes.length > 1 && (
                <>
                  <LinhaDoTempo
                    titulo="Inadimplência mês a mês"
                    pontos={adesoes.map((a) => ({ rotulo: curto(a.competencia), valor: a.inadimplencia }))}
                    formatar={(v) => pct(v)}
                    referencia={{
                      valor: inadimplenciaMedia,
                      rotulo: `média ${pct(inadimplenciaMedia)}`,
                    }}
                  />
                  <p className="rf-nota">
                    O eixo não começa no zero: entre {pct(Math.min(...adesoes.map((a) => a.inadimplencia)))} e{' '}
                    {pct(Math.max(...adesoes.map((a) => a.inadimplencia)))} a linha seria reta e não diria nada.
                    Os números à esquerda dizem onde ela está.
                  </p>
                </>
              )}
              <div className="rf-rolavel">
                <table className="rf-tabela">
                  <caption>
                    Quantas unidades pagaram cada competência, e quantas levaram o desconto
                  </caption>
                  <thead>
                    <tr>
                      <th scope="col">Competência</th>
                      <th scope="col">Pagaram</th>
                      <th scope="col">Não pagaram</th>
                      <th scope="col">Inadimplência</th>
                      <th scope="col">Pontuais</th>
                      <th scope="col">Pontualidade</th>
                    </tr>
                  </thead>
                  <tbody>
                    {adesoes.map((a) => (
                      <tr key={a.competencia}>
                        <th scope="row">{nomeMes(a.competencia)}</th>
                        <td>{a.pagantes}</td>
                        <td className={a.inadimplentes > 0 ? 'rf-menos' : undefined}>{a.inadimplentes}</td>
                        <td className={a.inadimplencia > 10 ? 'rf-menos' : undefined}>{pct(a.inadimplencia)}</td>
                        <td>{a.pontuais ?? '—'}</td>
                        <td>{a.pontualidade === null ? '—' : pct(a.pontualidade)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="rf-nota">
                Estes números não vêm de um cadastro de pagamentos: saem de uma divisão. Cada verba
                recebida, dividida pelo valor dela no boleto, dá quantas unidades pagaram; o desconto
                concedido, dividido pelo desconto do boleto, dá quantas foram pontuais. As verbas são
                independentes entre si, então elas se conferem umas às outras — em outubro de 2026, taxa,
                fundo de reserva, investimento e aporte deram as mesmas 613 unidades, ao centavo.
                {adesoes.some((a) => a.divergencia >= 1) && (
                  <> Em alguma competência as verbas discordaram entre si: vale conferir o demonstrativo
                  e o boleto antes de usar o número.</>
                )}
              </p>
              <p className="rf-nota">
                Vale enquanto a taxa for igual para todas as unidades, que é como a associação cobra hoje.
              </p>
            </section>
          </div>
        )}

        <div className="rf-grade">
          {caixa ? (
            <section className="rf-painel" aria-labelledby="rf-caixa">
              <h2 id="rf-caixa">
                Quando o dinheiro anda{' '}
                <small>{umMes ? 'regime de caixa · do ano inteiro' : 'regime de caixa'}</small>
              </h2>
              <dl className="rf-lista">
                <div>
                  <dt>Saldo em conta</dt>
                  <dd className={caixa.saldoAtual < 0 ? 'rf-menos' : undefined}>{reaisCurto.format(caixa.saldoAtual)}</dd>
                </div>
                <div>
                  <dt>Já comprometido</dt>
                  <dd>{caixa.aPagar === 0 ? 'nada em aberto' : reaisCurto.format(caixa.aPagar)}</dd>
                </div>
                <div>
                  <dt>Sobra livre</dt>
                  <dd className={caixa.saldoLivre < 0 ? 'rf-menos' : undefined}>{reaisCurto.format(caixa.saldoLivre)}</dd>
                </div>
                <div><dt>Saída média por mês</dt><dd>{reaisCurto.format(caixa.saidaMensalMedia)}</dd></div>
                {caixa.mesesDeFolga !== null && (
                  <div>
                    <dt>Folga no ritmo atual</dt>
                    <dd className={caixa.mesesDeFolga < 1 ? 'rf-menos' : undefined}>
                      {caixa.mesesDeFolga < 0.05
                        ? 'nenhuma'
                        : `${caixa.mesesDeFolga.toFixed(1).replace('.', ',')} ${caixa.mesesDeFolga < 2 ? 'mês' : 'meses'}`}
                    </dd>
                  </div>
                )}
              </dl>
              {caixa.saldoLivre < 0 && (
                <div className="rf-destaque">
                  <span>Comprometido além do que há em conta</span>
                  <b>{reaisCurto.format(caixa.saldoLivre)}</b>
                </div>
              )}
              {caixa.piorTrimestre && caixa.piorTrimestre.resultado < 0 && (
                <p className="rf-nota">
                  O trimestre que mais consumiu caixa foi {nomeMes(caixa.piorTrimestre.de)} a{' '}
                  {nomeMes(caixa.piorTrimestre.ate)}, com {reaisCurto.format(Math.abs(caixa.piorTrimestre.resultado))} a
                  menos. Vale olhar o que se concentrou aí antes de repetir o calendário no ano seguinte.
                </p>
              )}
              <p className="rf-nota">
                Os números acima são de competência: dizem se a taxa cobre o custeio. Estes são de caixa:
                dizem se o dinheiro está na conta quando a despesa vence. Uma compra parcelada entra
                inteira na competência e sai do caixa aos poucos.
              </p>
            </section>
          ) : (
            <section className="rf-painel" aria-labelledby="rf-caixa-vazio">
              <h2 id="rf-caixa-vazio">Quando o dinheiro anda</h2>
              <p className="rf-nota">
                O caixa do exercício ainda não foi carregado. Com ele, este painel mostra se o dinheiro
                está na conta quando a despesa vence — que é outra pergunta, diferente do consumo acima.
              </p>
            </section>
          )}

          <section className="rf-painel" aria-labelledby="rf-leitura">
            <h2 id="rf-leitura">O que isso quer dizer</h2>
            <dl className="rf-lista">
              <div>
                <dt>{precisaReajuste ? 'Falta na taxa de cada unidade' : 'Folga antes de faltar'}</dt>
                <dd>{precisaReajuste ? reais.format(Math.abs(diferenca)) : pct(folga)}</dd>
              </div>
              {umMes ? (
                <div><dt>Consumo do mês</dt><dd className={corDoConsumo(consumo)}>{pct(consumo)}</dd></div>
              ) : (
                <>
                  <div>
                    <dt>Mês que menos consumiu</dt>
                    <dd className={corDoConsumo(melhorMes.consumoDaReceita)}>
                      {pct(melhorMes.consumoDaReceita, 0)} · {curto(melhorMes.competencia)}
                    </dd>
                  </div>
                  <div>
                    <dt>Mês que mais consumiu</dt>
                    <dd className={corDoConsumo(piorMes.consumoDaReceita)}>
                      {pct(piorMes.consumoDaReceita, 0)} · {curto(piorMes.competencia)}
                    </dd>
                  </div>
                </>
              )}
              {!umMes && (
                <div>
                  <dt>Último apurado</dt>
                  <dd className={corDoConsumo(ultimo.consumoDaReceita)}>
                    {pct(ultimo.consumoDaReceita, 0)} · {nomeMes(ultimo.competencia)}
                  </dd>
                </div>
              )}
              {maiorGrupo && (
                <div><dt>Maior grupo de despesa</dt><dd>{maiorGrupo.nome} · {pct(maiorGrupo.participacao, 0)}</dd></div>
              )}
              <div><dt>Os dois maiores, somados</dt><dd>{pct(pessoalEEncargos, 0)} do custeio</dd></div>
            </dl>
            {precisaReajuste ? (
              <p className="rf-nota">
                A operação consome {pct(consumo)} do que a taxa associativa e a verba de investimento
                trazem: gasta {pct(consumo - 100)} a mais do que entra. A diferença,{' '}
                {umMes ? '' : 'cerca de '}{reaisCurto.format(Math.abs(deficit))}{umMes ? ' no mês' : ' por mês'}, vem de receitas que não estão
                previstas: juros, taxa de uso do Golden Gourmet, rendimento de aplicação, ressarcimento.
                Receita extraordinária paga conta no mês em que aparece, mas não se pode contar com ela
                para dimensionar a operação do ano.
              </p>
            ) : (
              <p className="rf-nota">
                A operação consome {pct(consumo)} do que a taxa associativa e a verba de investimento
                trazem, e sobram {umMes ? '' : 'cerca de '}
                {reaisCurto.format(Math.abs(deficit))}{umMes ? ' no mês' : ' por mês'} — mas {pct(folga)} de
                folga é menos de um mês de respiro. Os dois maiores grupos de despesa pesam{' '}
                {pct(pessoalEEncargos, 0)} do custeio, e é neles que um reajuste de convenção bate primeiro.
              </p>
            )}
          </section>
        </div>

        {caixa && caixa.meses.length > 0 && (
          <div className="rf-grade" style={{ gridTemplateColumns: '1fr' }}>
            <section className="rf-painel" aria-labelledby="rf-caixa-tabela">
              <h2 id="rf-caixa-tabela">Entradas e saídas da conta corrente</h2>
              <div className="rf-rolavel">
                <table className="rf-tabela">
                  <caption>Mês a mês, pelo que entrou e saiu da conta</caption>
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
                        <td className={corDoResultado(m.resultado)}>{reaisCurto.format(m.resultado)}</td>
                        <td className={m.saldo < 0 ? 'rf-menos' : undefined}>{reaisCurto.format(m.saldo)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        )}

        <div className="rf-grade" style={{ gridTemplateColumns: '1fr' }}>
          <section className="rf-painel" aria-labelledby="rf-tabela">
            <h2 id="rf-tabela">Mês a mês</h2>
            <div className="rf-rolavel">
              <table className="rf-tabela">
                <caption>Taxa, custeio, consumo e resultado de cada competência</caption>
                <thead>
                  <tr>
                    <th scope="col">Competência</th>
                    <th scope="col">Taxa + invest.</th>
                    <th scope="col">Custeio</th>
                    <th scope="col">Consumo</th>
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
                      <td className={corDoConsumo(m.consumoDaReceita)}>{pct(m.consumoDaReceita)}</td>
                      <td className={corDoResultado(m.sobraUnificada)}>{reaisCurto.format(m.sobraUnificada)}</td>
                      <td>{m.investimento ? reaisCurto.format(m.investimento) : '—'}</td>
                    </tr>
                  ))}
                  {!umMes && (
                  <tr className="rf-total">
                    <th scope="row">Período</th>
                    <td>{reaisCurto.format(exercicio.receitaUnificada)}</td>
                    <td>{reaisCurto.format(exercicio.custeio)}</td>
                    <td className={corDoConsumo(consumo)}>{pct(consumo)}</td>
                    <td className={corDoResultado(exercicio.resultadoOperacional)}>
                      {reaisCurto.format(exercicio.resultadoOperacional)}
                    </td>
                    <td>{reaisCurto.format(exercicio.investimento)}</td>
                  </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>

        <footer className="rf-rodape">
          <p>
            Este painel é a leitura de gestão da associação, feita sob medida para o Golden Park. A
            prestação de contas oficial continua sendo a que a administradora emite, no plano de contas
            padrão que ela usa para os condomínios que atende. Os dois partem dos mesmos lançamentos.
          </p>
          <p>
            A arrecadação soma a taxa associativa e a verba de investimento: é o que o morador paga para a
            associação operar. O fundo de reserva fica fora, porque o estatuto lhe dá destinação própria, e
            o aporte também, porque pertence ao projeto que o aprovou. Custeio é o que mantém a associação
            funcionando; compra de patrimônio e financiamento ficam fora dele.
          </p>
        </footer>
      </div>
    </div>
  );
}
