'use client';
import { pct } from '@/src/financeiro/formato';
import { useEffect, useRef, useState } from 'react';
import { resumir, totalGrupo, type Demonstrativo, type LinhaDemonstrativo } from '@/src/financeiro/modelo';
import type { IndicadoresMes } from '@/src/financeiro/indicadores';
import { Icone } from '@/src/site/icones';

const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
const PRINCIPAIS = 6; // receitas mostradas antes de "ver as outras"
const reais = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const mil = (v: number) => `${Math.round(v / 1000).toLocaleString('pt-BR')} mil`;
const partes = (competencia: string) => competencia.split('-').map(Number) as [number, number];
const nomeMes = (competencia: string) => { const [a, m] = partes(competencia); return `${MESES[m - 1]} de ${a}`; };
const ultimoDia = (competencia: string) => { const [a, m] = partes(competencia); return new Date(Date.UTC(a, m, 0)).toISOString().slice(0, 10).split('-').reverse().join('/'); };
const semMovimento = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Número que corre até o valor. Leitor de tela recebe só o valor final. */
function Valor({ valor }: { valor: number }) {
  const [atual, setAtual] = useState(valor);
  const mostrado = useRef(0);
  useEffect(() => {
    let quadro = 0;
    const de = mostrado.current, inicio = performance.now(), duracao = semMovimento() ? 0 : 1100;
    const passo = (t: number) => {
      const p = duracao ? Math.min(1, Math.max(0, t - inicio) / duracao) : 1;
      mostrado.current = p === 1 ? valor : de + (valor - de) * (1 - (1 - p) ** 3);
      setAtual(mostrado.current);
      if (p < 1) quadro = requestAnimationFrame(passo);
    };
    quadro = requestAnimationFrame(passo);
    return () => cancelAnimationFrame(quadro);
  }, [valor]);
  return <><span aria-hidden="true">{reais.format(atual)}</span><span className="fin-leitor">{reais.format(valor)}</span></>;
}

export function PainelFinanceiro({ meses, analises = {} }: { meses: Demonstrativo[]; analises?: Record<string, IndicadoresMes> }) {
  const ultimo = meses.length - 1;
  const [indice, setIndice] = useState(ultimo);
  const [passando, setPassando] = useState(false); // passa os meses em sequência
  const [girando, setGirando] = useState(false); // destaque que percorre os grupos de despesa
  const [foco, setFoco] = useState(0);
  const [pronto, setPronto] = useState(false); // barras crescem a partir do zero

  useEffect(() => { setPronto(true); setGirando(!semMovimento()); }, []);

  const mes = meses[indice]!;
  const r = resumir(mes);
  const grupos = mes.despesas.map((g) => ({ ...g, total: totalGrupo(g) })).sort((a, b) => b.total - a.total);
  const receitas = [...mes.receitas].sort((a, b) => b.valor - a.valor);
  const maiorGrupo = Math.max(1, ...grupos.map((g) => g.total));
  const maiorReceita = Math.max(1, ...receitas.map((x) => x.valor));
  const historico = meses.map((m) => ({ competencia: m.competencia, ...resumir(m) }));
  const maiorMes = Math.max(1, ...historico.flatMap((h) => [h.receitas, h.despesas]));

  useEffect(() => {
    if (!passando) return;
    const t = setTimeout(() => (indice < ultimo ? setIndice(indice + 1) : setPassando(false)), 2400);
    return () => clearTimeout(t);
  }, [passando, indice, ultimo]);
  useEffect(() => {
    if (!girando) return;
    const t = setInterval(() => setFoco((f) => f + 1), 3200);
    return () => clearInterval(t);
  }, [girando]);

  const escolher = (i: number) => { setPassando(false); setIndice(i); };
  const emMovimento = passando || girando;
  const alternar = () => { setPassando(false); setGirando(!emMovimento); };
  const verAno = () => { setIndice(0); setPassando(true); };
  const largura = (v: number, maior: number) => ({ width: pronto ? `${Math.max(0, (100 * v) / maior)}%` : '0%' });
  const destaque = grupos[foco % grupos.length]!;
  const deCem = r.despesas ? (100 * destaque.total) / r.despesas : 0;

  const analise = analises[mes.competencia];
  const blocos = analise
    ? [
        { nome: 'Manter o condomínio funcionando', chave: 'custeio', valor: analise.custeio, ajuda: 'Pessoal, energia, água, vigilância e manutenção — o gasto que se repete todo mês.' },
        { nome: 'Obras e equipamentos', chave: 'investimento', valor: analise.investimento, ajuda: 'O que fica no patrimônio da associação depois de pago.' },
        { nome: 'Parcelas de financiamento', chave: 'financiamento', valor: analise.financiamento, ajuda: 'Compromissos assumidos em exercícios anteriores.' },
      ].filter((b) => b.valor > 0)
    : [];
  const maiorBloco = Math.max(1, ...blocos.map((b) => b.valor));

  const linhaReceita = (x: LinhaDemonstrativo) => (
    <div className="fin-receita" key={x.nome}>
      <span className="fin-linha"><span>{x.nome}</span><strong>{reais.format(x.valor)}</strong></span>
      {x.valor > 0 && <span className="fin-trilho" aria-hidden="true"><span className="fin-barra fin-barra-receita" style={largura(x.valor, maiorReceita)} /></span>}
    </div>
  );

  return (
    <>
      <div className="fin-controles">
        <div className="fin-meses">
          <button type="button" aria-label="Mês anterior" disabled={indice === 0} onClick={() => escolher(indice - 1)}>‹</button>
          <strong aria-live={passando ? 'off' : 'polite'}>{nomeMes(mes.competencia)}</strong>
          <button type="button" aria-label="Próximo mês" disabled={indice === ultimo} onClick={() => escolher(indice + 1)}>›</button>
        </div>
        <div className="fin-acoes">
          {meses.length > 1 && <button type="button" className="fin-botao fin-botao-principal" onClick={verAno} disabled={passando}>▶ Ver mês a mês</button>}
          <button type="button" className="fin-botao" aria-label={emMovimento ? 'Pausar movimento' : 'Retomar movimento'} onClick={alternar}>{emMovimento ? '❚❚ Pausar' : '▶ Retomar'}</button>
        </div>
      </div>

      <section className="fin-resumo" aria-labelledby="fin-saldo">
        <h2 id="fin-saldo">Saldo em {ultimoDia(mes.competencia)}</h2>
        <p className="fin-saldo"><Valor valor={r.atual} /></p>
        <dl>
          <div><dt>Saldo anterior</dt><dd><Valor valor={r.anterior} /></dd></div>
          <div><dt>+ Receitas</dt><dd><Valor valor={r.receitas} /></dd></div>
          <div><dt>− Despesas</dt><dd><Valor valor={r.despesas} /></dd></div>
          <div className="fin-resultado"><dt>= Resultado do mês</dt><dd><Valor valor={r.resultado} /></dd></div>
        </dl>
        {r.resultado < 0 && <p className="fin-nota">As despesas passaram das receitas neste mês. A diferença saiu do saldo acumulado.</p>}
      </section>

      {analise && blocos.length > 0 && (
        <section className="perfis-bloco fin-blocos" aria-labelledby="fin-divisao">
          <header className="perfis-faixa"><Icone chave="moeda" /><h2 id="fin-divisao">Como o mês se divide</h2></header>
          <p className="fin-nota">Nem todo gasto é igual: manter a associação funcionando é diferente de investir no condomínio.</p>
          {blocos.map((b) => (
            <div className="fin-bloco" key={b.chave}>
              <span className="fin-linha"><span>{b.nome}</span><strong>{reais.format(b.valor)}</strong></span>
              <span className="fin-trilho" aria-hidden="true"><span className={`fin-barra fin-barra-${b.chave}`} style={largura(b.valor, maiorBloco)} /></span>
              <small>{b.ajuda}</small>
            </div>
          ))}
          {analise.coberturaDaTaxa !== null && (
            <p className="fin-cobertura">
              A taxa associativa do mês cobriu <strong>{pct(analise.coberturaDaTaxa, 0)}</strong> do custo de manter a associação funcionando
              {analise.custeioPorUnidade !== null && <> — {reais.format(analise.custeioPorUnidade)} por unidade</>}.
            </p>
          )}
        </section>
      )}

      {meses.length > 1 && (
        <section className="perfis-bloco" aria-labelledby="fin-historico">
          <header className="perfis-faixa"><Icone chave="calendario" /><h2 id="fin-historico">Mês a mês</h2></header>
          <p className="fin-legenda"><span className="fin-cor fin-cor-receita" /> Receitas <span className="fin-cor fin-cor-despesa" /> Despesas · toque em um mês para abrir</p>
          <div className="fin-historico">
            {historico.map((h, i) => (
              <button type="button" key={h.competencia} aria-pressed={i === indice} onClick={() => escolher(i)}
                aria-label={`${nomeMes(h.competencia)}: receitas ${reais.format(h.receitas)}, despesas ${reais.format(h.despesas)}`}>
                <span className="fin-colunas">
                  <span className="fin-coluna fin-cor-receita" style={{ height: pronto ? `${(100 * h.receitas) / maiorMes}%` : '0%' }} />
                  <span className="fin-coluna fin-cor-despesa" style={{ height: pronto ? `${(100 * h.despesas) / maiorMes}%` : '0%' }} />
                </span>
                <span>{MESES[partes(h.competencia)[1] - 1]!.slice(0, 3)}</span>
              </button>
            ))}
          </div>
          <p className="fin-rodape">{nomeMes(mes.competencia)}: receitas de R$ {mil(r.receitas)} e despesas de R$ {mil(r.despesas)}.</p>
        </section>
      )}

      <section className="perfis-bloco" aria-labelledby="fin-despesas">
        <header className="perfis-faixa"><Icone chave="grafico" /><h2 id="fin-despesas">Para onde vai o dinheiro</h2></header>
        <p className="fin-destaque" key={destaque.nome}>De cada R$ 100 gastos, <strong>{reais.format(deCem)}</strong> foram para <strong>{destaque.nome}</strong></p>
        <div className="fin-lista">
          {grupos.map((g) => (
            <details key={g.nome} className={g === destaque ? 'fin-grupo fin-grupo-foco' : 'fin-grupo'}>
              <summary>
                <span className="fin-linha"><span>{g.nome}</span><strong>{reais.format(g.total)}</strong></span>
                <span className="fin-trilho" aria-hidden="true"><span className="fin-barra" style={largura(g.total, maiorGrupo)} /></span>
              </summary>
              <ul>{g.itens.map((i, n) => <li className="fin-linha" key={n}><span>{i.nome}</span><span>{reais.format(i.valor)}</span></li>)}</ul>
            </details>
          ))}
          <p className="fin-linha fin-total"><span>Total das despesas</span><strong>{reais.format(r.despesas)}</strong></p>
        </div>
      </section>

      <section className="perfis-bloco" aria-labelledby="fin-receitas">
        <header className="perfis-faixa"><Icone chave="moeda" /><h2 id="fin-receitas">De onde vem o dinheiro</h2></header>
        <div className="fin-lista">
          {receitas.slice(0, PRINCIPAIS).map(linhaReceita)}
          {receitas.length > PRINCIPAIS && <details className="fin-mais"><summary>Ver as outras {receitas.length - PRINCIPAIS} receitas e descontos</summary>{receitas.slice(PRINCIPAIS).map(linhaReceita)}</details>}
          <p className="fin-linha fin-total"><span>Total das receitas</span><strong>{reais.format(r.receitas)}</strong></p>
        </div>
      </section>

      <section className="perfis-bloco" aria-labelledby="fin-contas">
        <header className="perfis-faixa"><Icone chave="escudo" /><h2 id="fin-contas">Contas e fundos</h2></header>
        <div className="fin-contas">
          {mes.contas.map((c) => (
            <article key={c.nome}>
              <h3>{c.nome}</h3>
              <p><Valor valor={c.atual} /></p>
              <dl>
                <div><dt>Saldo anterior</dt><dd>{reais.format(c.anterior)}</dd></div>
                <div><dt>Entradas</dt><dd>{reais.format(c.creditos)}</dd></div>
                <div><dt>Saídas</dt><dd>{reais.format(c.debitos)}</dd></div>
              </dl>
            </article>
          ))}
        </div>
        <p className="fin-rodape">Entradas e saídas incluem transferências entre as contas da associação.</p>
      </section>

      <p className="fin-rodape">Fonte: prestação de contas mensal da administradora, a mesma que acompanha o boleto. Valores consolidados, atualizados após o fechamento de cada mês.</p>
    </>
  );
}
