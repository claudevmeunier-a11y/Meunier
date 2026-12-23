import './infograficos.css';

/** Pequenos infográficos animados do dashboard do Food Truck (SVG e CSS puros, sem dependências). */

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
} as const;
export function IconeKpi({ chave }: { chave: keyof typeof ICONES }) {
  return <span className="ig-icone" aria-hidden="true"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={ICONES[chave]} /></svg></span>;
}

export type Fatia = { rotulo: string; valor: number; cor: string; href?: string };

/** Rosca com o total no centro e legenda ao lado. */
export function Rosca({ fatias, centro, legendaCentro, titulo }: { fatias: Fatia[]; centro: string | number; legendaCentro: string; titulo: string }) {
  const total = fatias.reduce((s, f) => s + f.valor, 0);
  const R = 42; const C = 2 * Math.PI * R;
  let acumulado = 0;
  const descricao = fatias.map((f) => `${f.rotulo}: ${f.valor}`).join('; ');
  return (
    <div className="ig-rosca">
      <svg viewBox="0 0 110 110" width="118" height="118" role="img" aria-label={`${titulo}. ${descricao}`}>
        <circle cx="55" cy="55" r={R} fill="none" stroke="var(--ig-trilho)" strokeWidth="16" />
        {total > 0 && fatias.map((f) => {
          const parte = (f.valor / total) * C;
          const el = parte > 0 ? <circle key={f.rotulo} className="ig-fatia" cx="55" cy="55" r={R} fill="none" stroke={f.cor} strokeWidth="16"
            strokeDasharray={`${parte} ${C - parte}`} strokeDashoffset={-acumulado} transform="rotate(-90 55 55)"
            style={{ ['--ig-c' as string]: C, ['--ig-o' as string]: -acumulado }} /> : null;
          acumulado += parte;
          return el;
        })}
        <text x="55" y="54" textAnchor="middle" className="ig-rosca-num">{centro}</text>
        <text x="55" y="70" textAnchor="middle" className="ig-rosca-leg" {...(legendaCentro.length > 9 ? { textLength: 56, lengthAdjust: 'spacingAndGlyphs' } : {})}>{legendaCentro}</text>
      </svg>
      <ul className="ig-legenda">
        {fatias.map((f) => {
          const pct = total ? Math.round((f.valor * 100) / total) : 0;
          const corpo = <><i style={{ background: f.cor }} aria-hidden="true" /><span>{f.rotulo}</span><strong>{f.valor}</strong><small>{pct}%</small></>;
          return <li key={f.rotulo}>{f.href ? <a href={f.href}>{corpo}</a> : corpo}</li>;
        })}
      </ul>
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
export function Tendencia({ pontos, rotulos, cor = '#2f6b49' }: { pontos: number[]; rotulos: string[]; cor?: string }) {
  if (pontos.length < 2) return null;
  const L = 120, A = 32, max = Math.max(1, ...pontos);
  const xy = pontos.map((v, i) => [(i * L) / (pontos.length - 1), A - 3 - (v / max) * (A - 6)] as const);
  const linha = xy.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
  const [ux, uy] = xy[xy.length - 1]!;
  return (
    <svg className="ig-tendencia" viewBox={`-3 0 ${L + 6} ${A}`} preserveAspectRatio="none" role="img"
      aria-label={`Tendência: ${pontos.map((v, i) => `${rotulos[i]} ${v}`).join(', ')}`}>
      <path className="ig-area" d={`${linha} L${L} ${A} L0 ${A} Z`} fill={cor} opacity=".14" />
      <path className="ig-linha" pathLength={1} d={linha} fill="none" stroke={cor} strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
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
              <div className="ig-coluna-pilha" style={{ height: `${(soma / max) * 100}%` }}>
                {partes.map((p) => m[p.chave] > 0 && <span key={p.chave} style={{ flexGrow: m[p.chave], background: p.cor }} />)}
              </div>
              {m.faltas > 0 && <span className="ig-coluna-falta" title={`${m.faltas} faltas`}>{m.faltas}</span>}
              <small>{m.mes.slice(5)}/{m.mes.slice(2, 4)}</small>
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
