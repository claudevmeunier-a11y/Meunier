import './infograficos.css';
import { Fragment } from 'react';

/** Uma casa decimal com vírgula: toFixed escreve ponto, que em português é separador de milhar. */
const comVirgula = (v: number) => v.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/** Infográficos animados dos painéis da plataforma (SVG e CSS puros, sem dependências).
 *  Compartilhados entre o Food Truck e a Tesouraria: antes de criar um gráfico novo,
 *  verifique se um destes serve. Toda animação respeita prefers-reduced-motion. */

/** Número que conta de 0 até o valor (CSS). O valor real fica disponível para leitores de tela. */
export function NumeroAnimado({ valor }: { valor: number }) {
  return <strong className="ig-num"><span className="ig-num-anim" aria-hidden="true" style={{ ['--ig-n' as string]: valor }} /><span className="sr-only">{valor}</span></strong>;
}

const ICONES = {
  calendario: 'M3 5h18v16H3zM3 10h18M8 3v4M16 3v4',
  confirmado: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM8.5 12.5l2.5 2.5 4.5-5',
  relogio: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3 2',
  cancelado: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM9 9l6 6M15 9l-6 6',
  fila: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8',
  cobertura: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 3v9l6.4 6.4',
  casa: 'M3 10.5 12 3l9 7.5M5 9.5V21h14V9.5M10 21v-6h4v6',
  balanca: 'M12 3v18M7 7h10M5 7 2 14h6zM19 7l-3 7h6zM8 21h8',
  alerta: 'M12 3 2 20h20zM12 9v5M12 17.5v.5',
  fundo: 'M3 7h18v12H3zM3 11h18M7 15h4',
  moeda: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v10M9.5 9.5h4a1.75 1.75 0 0 1 0 3.5h-3a1.75 1.75 0 0 0 0 3.5h4',
} as const;
export function IconeKpi({ chave }: { chave: keyof typeof ICONES }) {
  return <span className="ig-icone" aria-hidden="true"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={ICONES[chave]} /></svg></span>;
}

export type Fatia = { rotulo: string; valor: number; cor: string; href?: string };

/**
 * Rosca com o total no centro e rótulos por fora, ligados à fatia por uma linha.
 * Os rótulos ficam fora do desenho para não espremer o texto em tela estreita, que era o
 * que partia os nomes letra a letra na legenda ao lado. Quando dois caem na mesma altura,
 * o de baixo desce o necessário para não encobrir o de cima.
 */
export function Rosca({ fatias, centro, legendaCentro, titulo, formatar }: { fatias: Fatia[]; centro: string | number; legendaCentro: string; titulo: string; formatar?: (v: number) => string }) {
  const total = fatias.reduce((s, f) => s + f.valor, 0);
  const mostrar = formatar ?? ((v: number) => String(v));
  const centroTexto = String(centro);
  const LARGURA = 360, ALTURA = 200, cx = 180, cy = 97, R = 52, ESPESSURA = 16;
  const C = 2 * Math.PI * R;
  const descricao = fatias.map((f) => `${f.rotulo}: ${mostrar(f.valor)}`).join('; ');

  let somaAngulo = 0;
  const marcas = fatias.filter((f) => f.valor > 0).map((f) => {
    const meio = somaAngulo + f.valor / 2;
    somaAngulo += f.valor;
    const angulo = (meio / total) * 2 * Math.PI - Math.PI / 2;
    const borda = R + ESPESSURA / 2;
    return {
      fatia: f,
      pct: Math.round((f.valor * 100) / total),
      direita: Math.cos(angulo) >= 0,
      x1: cx + Math.cos(angulo) * borda, y1: cy + Math.sin(angulo) * borda,
      x2: cx + Math.cos(angulo) * (borda + 12), y2: cy + Math.sin(angulo) * (borda + 12),
      y: cy + Math.sin(angulo) * (borda + 12),
    };
  });
  const ALTURA_ROTULO = 32, TOPO = 18, BASE = ALTURA - 18;
  for (const lado of [true, false]) {
    const grupo = marcas.filter((m) => m.direita === lado).sort((a, b) => a.y - b.y);
    let minimo = TOPO;
    for (const m of grupo) { m.y = Math.max(m.y, minimo); minimo = m.y + ALTURA_ROTULO; }
    let maximo = BASE;
    for (const m of [...grupo].reverse()) { m.y = Math.min(m.y, maximo); maximo = m.y - ALTURA_ROTULO; }
  }
  const temLink = marcas.some((m) => m.fatia.href);
  // Fatia zerada não tem onde apontar na rosca; vai numa linha à parte para o número não sumir da tela.
  const zerados = fatias.filter((f) => f.valor === 0);

  let acumulado = 0;
  return (
    <div className="ig-rosca">
      <svg viewBox={`0 0 ${LARGURA} ${ALTURA}`} role={temLink ? 'group' : 'img'} aria-label={`${titulo}. ${descricao}`}>
        <circle cx={cx} cy={cy} r={R} fill="none" stroke="var(--ig-trilho)" strokeWidth={ESPESSURA} />
        {total > 0 && fatias.map((f) => {
          const parte = (f.valor / total) * C;
          const el = parte > 0 ? <circle key={f.rotulo} className="ig-fatia" cx={cx} cy={cy} r={R} fill="none" stroke={f.cor} strokeWidth={ESPESSURA}
            strokeDasharray={`${parte} ${C - parte}`} strokeDashoffset={-acumulado} transform={`rotate(-90 ${cx} ${cy})`}
            style={{ ['--ig-c' as string]: C, ['--ig-o' as string]: -acumulado }} /> : null;
          acumulado += parte;
          return el;
        })}
        <text x={cx} y={cy - 1} textAnchor="middle" className="ig-rosca-num" {...(centroTexto.length > 7 ? { textLength: 62, lengthAdjust: 'spacingAndGlyphs' as const } : {})}>{centroTexto}</text>
        <text x={cx} y={cy + 15} textAnchor="middle" className="ig-rosca-leg" {...(legendaCentro.length > 9 ? { textLength: 56, lengthAdjust: 'spacingAndGlyphs' as const } : {})}>{legendaCentro}</text>
        {marcas.map((m) => {
          const xCotovelo = m.direita ? cx + 86 : cx - 86;
          const xTexto = m.direita ? xCotovelo + 6 : xCotovelo - 6;
          const conteudo = (
            <>
              <polyline className="ig-chamada-linha" points={`${m.x1},${m.y1} ${m.x2},${m.y2} ${xCotovelo},${m.y}`} fill="none" />
              <circle cx={xCotovelo} cy={m.y} r="2.5" fill={m.fatia.cor} />
              <text x={xTexto} y={m.y - 3} textAnchor={m.direita ? 'start' : 'end'} className="ig-chamada-nome">{m.fatia.rotulo}</text>
              <text x={xTexto} y={m.y + 12} textAnchor={m.direita ? 'start' : 'end'} className="ig-chamada-valor">{mostrar(m.fatia.valor)} · {m.pct}%</text>
            </>
          );
          return m.fatia.href
            ? <a key={m.fatia.rotulo} href={m.fatia.href} className="ig-chamada" aria-label={`${m.fatia.rotulo}: ${mostrar(m.fatia.valor)}, ${m.pct}%`}>{conteudo}</a>
            : <g key={m.fatia.rotulo} className="ig-chamada">{conteudo}</g>;
        })}
      </svg>
      {zerados.length > 0 && <p className="ig-rosca-zerados">{zerados.map((f) => `${f.rotulo}: 0`).join(' · ')}</p>}
    </div>
  );
}

/** Barra fina de participação (ex.: confirmados sobre o total do mês). */
export function BarraParte({ valor, total, cor, rotulo }: { valor: number; total: number; cor: string; rotulo: string }) {
  const pct = total ? Math.round((valor * 100) / total) : 0;
  return (
    <span className="ig-barra" role="img" aria-label={`${rotulo}: ${pct}% do mês`}>
      <span className="ig-barra-trilho"><span className="ig-barra-cheia" style={{ width: `${pct}%`, background: cor }} /></span>
      <em>{pct}%</em>
    </span>
  );
}

/** Linha de tendência dos últimos meses. */
export function Tendencia({ pontos, rotulos, cor = '#2f6b49', base = 'zero' }: { pontos: number[]; rotulos: string[]; cor?: string; base?: 'zero' | 'ajustada' }) {
  if (pontos.length < 2) return null;
  const L = 120, A = 32;
  // Com base ajustada o piso acompanha o menor valor, senão uma série que varia pouco
  // (uma cobertura entre 79% e 105%, por exemplo) vira uma linha reta colada no topo.
  const teto = Math.max(1, ...pontos);
  const piso = base === 'ajustada' ? Math.min(...pontos) - (teto - Math.min(...pontos)) * 0.25 : 0;
  const faixa = Math.max(1, teto - piso);
  const xy = pontos.map((v, i) => [(i * L) / (pontos.length - 1), A - 3 - ((v - piso) / faixa) * (A - 6)] as const);
  const linha = xy.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
  const [ux, uy] = xy[xy.length - 1]!;
  return (
    <svg className="ig-tendencia" viewBox={`-3 0 ${L + 6} ${A}`} preserveAspectRatio="none" role="img"
      aria-label={`Tendência: ${pontos.map((v, i) => `${rotulos[i]} ${v}`).join(', ')}`}>
      <path className="ig-area" d={`${linha} L${L} ${A} L0 ${A} Z`} fill={cor} opacity=".14" />
      <path className="ig-linha" d={linha} fill="none" stroke={cor} strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      <circle className="ig-ponto" cx={ux} cy={uy} r="2.8" fill={cor} />
    </svg>
  );
}

/** Anel de progresso (ex.: fornecedores com documento). */
export function Anel({ valor, total, cor, titulo }: { valor: number; total: number; cor: string; titulo: string }) {
  const pct = total ? Math.round((valor * 100) / total) : 0;
  const R = 42, C = 2 * Math.PI * R, parte = (pct / 100) * C;
  return (
    <svg viewBox="0 0 110 110" width="118" height="118" role="img" aria-label={`${titulo}: ${pct}%`}>
      <circle cx="55" cy="55" r={R} fill="none" stroke="var(--ig-trilho)" strokeWidth="12" />
      {parte > 0 && <circle className="ig-fatia" cx="55" cy="55" r={R} fill="none" stroke={cor} strokeWidth="12" strokeLinecap="round" strokeDasharray={`${parte} ${C - parte}`} transform="rotate(-90 55 55)" style={{ ['--ig-c' as string]: C, ['--ig-o' as string]: 0 }} />}
      <text x="55" y="61" textAnchor="middle" className="ig-rosca-num">{pct}%</text>
    </svg>
  );
}

export type MesEvolucao = { mes: string; total: number; confirmados: number; aguardando: number; cancelados: number; faltas: number };

/** Colunas empilhadas por mês (confirmados, aguardando, cancelados), crescendo em sequência ao abrir a tela. */
export function BarrasEvolucao({ meses }: { meses: MesEvolucao[] }) {
  const max = Math.max(1, ...meses.map((m) => m.confirmados + m.aguardando + m.cancelados));
  const partes = [
    { chave: 'confirmados' as const, cor: '#3f8a5c', rotulo: 'Confirmados' },
    { chave: 'aguardando' as const, cor: '#c9a040', rotulo: 'Aguardando' },
    { chave: 'cancelados' as const, cor: '#c0504d', rotulo: 'Cancelados' },
  ];
  return (
    <div className="ig-evolucao">
      <ul className="ig-evolucao-legenda" aria-hidden="true">
        {partes.map((p) => <li key={p.chave}><i style={{ background: p.cor }} />{p.rotulo}</li>)}
        <li><i className="ig-falta" />Faltas</li>
      </ul>
      <div className="ig-colunas" style={{ ['--ig-qtd' as string]: meses.length }}>
        {meses.map((m, i) => {
          const soma = m.confirmados + m.aguardando + m.cancelados;
          return (
            <div key={m.mes} className="ig-coluna" style={{ ['--ig-i' as string]: i }}
              role="img" aria-label={`${m.mes.slice(5)}/${m.mes.slice(0, 4)}: ${m.total} agendamentos, ${m.confirmados} confirmados, ${m.aguardando} aguardando, ${m.cancelados} cancelados, ${m.faltas} faltas`}>
              <strong className="ig-coluna-total">{m.total}</strong>
              {/* A barra mede dentro da área, que tem altura própria. Antes media contra a coluna
                  inteira, de altura automática, e as barras saíam quase todas do mesmo tamanho. */}
              <div className="ig-coluna-area">
                <div className="ig-coluna-pilha" style={{ height: `${(soma / max) * 100}%` }}>
                  {partes.map((p) => m[p.chave] > 0 && <span key={p.chave} style={{ flexGrow: m[p.chave], background: p.cor }} />)}
                </div>
              </div>
              {m.faltas > 0 && <span className="ig-coluna-falta" title={`${m.faltas} faltas`}>{m.faltas}</span>}
              <small>{m.mes.slice(5)}<span className="ig-coluna-ano">/{m.mes.slice(2, 4)}</span></small>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** Barra única dividida em partes: percentual dentro de cada cor, à esquerda, e o nome da categoria logo abaixo. */
export function BarraDividida({ partes }: { partes: Fatia[] }) {
  const total = partes.reduce((s, p) => s + p.valor, 0);
  const visiveis = partes.filter((p) => p.valor > 0);
  return (
    <div className="ig-dividida" role="img" aria-label={partes.map((p) => `${p.rotulo}: ${p.valor} (${total ? Math.round((p.valor * 100) / total) : 0}%)`).join('; ')}>
      {total === 0 ? <div className="ig-dividida-vazia">Sem agendamentos no período</div> : visiveis.map((p) => (
        <div key={p.rotulo} className="ig-dividida-parte" style={{ flexGrow: p.valor }}>
          <span className="ig-dividida-cor ig-barra-cheia" style={{ background: p.cor }}>{Math.round((p.valor * 100) / total)}%</span>
          <span className="ig-dividida-nome">{p.rotulo} <strong>{p.valor}</strong></span>
        </div>
      ))}
    </div>
  );
}

export type SerieMes = { mes: string; valores: number[] };

/**
 * Colunas lado a lado por mês, para comparar duas ou três séries de dinheiro
 * (por exemplo, o que a taxa arrecada contra o que o custeio consome).
 * As colunas sobem em sequência ao abrir a tela.
 */
export function ColunasComparadas({
  meses,
  series,
  formatar,
}: {
  meses: SerieMes[];
  series: { rotulo: string; cor: string }[];
  formatar: (v: number) => string;
}) {
  const max = Math.max(1, ...meses.flatMap((m) => m.valores));
  return (
    <div className="ig-evolucao">
      <ul className="ig-evolucao-legenda" aria-hidden="true">
        {series.map((s) => <li key={s.rotulo}><i style={{ background: s.cor }} />{s.rotulo}</li>)}
      </ul>
      <div className="ig-comparadas" data-denso={meses.length > 8 ? 'sim' : undefined} style={{ ['--ig-qtd' as string]: meses.length }}>
        {meses.map((m, i) => (
          <div key={m.mes} className="ig-comparada" style={{ ['--ig-i' as string]: i }}
            role="img" aria-label={`${m.mes.slice(5)}/${m.mes.slice(0, 4)}: ${series.map((s, j) => `${s.rotulo} ${formatar(m.valores[j] ?? 0)}`).join(', ')}`}>
            <div className="ig-comparada-pilha">
              {series.map((s, j) => (
                <span key={s.rotulo} className="ig-comparada-barra"
                  style={{ height: `${((m.valores[j] ?? 0) / max) * 100}%`, background: s.cor, ['--ig-j' as string]: j }} />
              ))}
            </div>
            <small>{m.mes.slice(5)}/{m.mes.slice(2, 4)}</small>
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * Medidor de cobertura: a barra anda até o percentual e a marca dos 100% fica fixa,
 * para o gestor ver num relance se a taxa paga o custeio ou fica aquém dele.
 */
export function Medidor({
  pct,
  rotulo,
}: {
  /** Quanto do total foi consumido. 100 é o total inteiro. */
  pct: number;
  rotulo: string;
}) {
  // O trilho inteiro é a receita: o topo é 100%, e a barra sobe até onde o gasto
  // alcançou. Gastar mais do que entrou enche o trilho e fica dito em palavras,
  // porque não há para onde a barra subir.
  const altura = Math.min(100, Math.max(0, pct));
  const cor = pct > 100 ? '#c0504d' : pct > 97 ? '#c9a040' : '#3f8a5c';
  const excedeu = pct > 100;
  return (
    <div className="ig-medidor" role="img" aria-label={`${rotulo}: ${comVirgula(pct)}%`}>
      <div className="ig-medidor-trilho">
        <span className="ig-medidor-cheio ig-barra-sobe" style={{ height: `${altura}%`, background: cor }} />
      </div>
      <div className="ig-medidor-escala" aria-hidden="true">
        <span className={excedeu ? 'ig-medidor-acima' : undefined}>
          {excedeu ? `${comVirgula(pct - 100)}% acima` : 'toda a receita'}
        </span>
        <span>0%</span>
      </div>
    </div>
  );
}

/**
 * Barras empilhadas verticalmente, uma por categoria, com o rótulo dentro.
 *
 * O preenchimento colorido mostra a proporção; o texto fica sobre o trilho
 * inteiro, e não só sobre a parte pintada, senão as categorias pequenas
 * ficariam com o nome espremido num pedaço de barra de poucos pixels.
 */
export function BarrasRotuladas({
  fatias,
  formatar,
  titulo,
}: {
  fatias: { rotulo: string; valor: number; cor: string }[];
  formatar: (v: number) => string;
  titulo: string;
}) {
  const total = fatias.reduce((s, f) => s + f.valor, 0);
  if (total <= 0) return null;
  const maior = Math.max(...fatias.map((f) => f.valor));
  return (
    <ul className="ig-barras" aria-label={titulo}>
      {fatias.map((f, i) => {
        const parte = (f.valor / total) * 100;
        return (
          <li key={f.rotulo} className="ig-barra-linha" style={{ ['--ig-i' as string]: i }}>
            <span
              className="ig-barra-preenchida ig-barra-cheia"
              // A escala é pela maior fatia, para que a diferença entre elas se veja.
              style={{ width: `${(f.valor / maior) * 100}%`, background: f.cor }}
              aria-hidden="true"
            />
            <span className="ig-barra-texto">
              <span className="ig-barra-nome">
                {f.rotulo} <span className="ig-barra-pct">({parte.toFixed(1).replace('.', ',')}%)</span>
              </span>
              <strong className="ig-barra-valor">{formatar(f.valor)}</strong>
            </span>
          </li>
        );
      })}
    </ul>
  );
}

/**
 * Duas colunas lado a lado para o mesmo fato: o que a unidade custa e o que
 * ela paga. As barras saem do zero, sem cortar o eixo: quando os dois valores
 * são próximos, as colunas ficam parecidas mesmo — e é isso que está
 * acontecendo. Um eixo truncado faria 2,8% de diferença parecer um abismo.
 */
export function ColunasDeValor({
  colunas,
  diferenca,
  formatar,
  titulo,
}: {
  colunas: { rotulo: string; valor: number; cor: string }[];
  /** Texto da diferença, mostrado entre as duas colunas. */
  diferenca?: { rotulo: string; valor: number; positiva: boolean };
  formatar: (v: number) => string;
  titulo: string;
}) {
  const max = Math.max(1, ...colunas.map((c) => c.valor));
  return (
    <div className="ig-colunas-valor">
      <div className="ig-colunas-valor-grade" role="img"
        aria-label={`${titulo}: ${colunas.map((c) => `${c.rotulo} ${formatar(c.valor)}`).join(', ')}`}>
        {colunas.map((c, i) => (
          <Fragment key={c.rotulo}>
            {/* A diferença fica entre as duas colunas, que é onde ela se lê:
                é o vão entre uma e outra que ela mede. */}
            {diferenca && i === 1 ? (
              <p className={`ig-colunas-valor-dif ${diferenca.positiva ? 'ig-dif-sobra' : 'ig-dif-falta'}`}>
                <span>{diferenca.rotulo}</span>
                <strong>{formatar(Math.abs(diferenca.valor))}</strong>
              </p>
            ) : null}
            <div className="ig-coluna-valor" style={{ ['--ig-i' as string]: i }}>
              <strong className="ig-coluna-valor-num">{formatar(c.valor)}</strong>
              <div className="ig-coluna-valor-trilho">
                <span className="ig-coluna-valor-barra ig-barra-sobe"
                  style={{ height: `${(c.valor / max) * 100}%`, background: c.cor }} />
              </div>
              <small className="ig-coluna-valor-rotulo">{c.rotulo}</small>
            </div>
          </Fragment>
        ))}
      </div>
    </div>
  );
}
