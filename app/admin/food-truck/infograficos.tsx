import './infograficos.css';

/** Pequenos infográficos do dashboard do Food Truck (SVG puro, sem dependências). */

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
        <circle cx="55" cy="55" r={R} fill="none" stroke="var(--ig-trilho)" strokeWidth="14" />
        {total > 0 && fatias.map((f) => {
          const parte = (f.valor / total) * C;
          const el = parte > 0 ? <circle key={f.rotulo} cx="55" cy="55" r={R} fill="none" stroke={f.cor} strokeWidth="14"
            strokeDasharray={`${parte} ${C - parte}`} strokeDashoffset={-acumulado} transform="rotate(-90 55 55)" /> : null;
          acumulado += parte;
          return el;
        })}
        <text x="55" y="54" textAnchor="middle" className="ig-rosca-num">{centro}</text>
        <text x="55" y="70" textAnchor="middle" className="ig-rosca-leg">{legendaCentro}</text>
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
      <span className="ig-barra-trilho"><span style={{ width: `${pct}%`, background: cor }} /></span>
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
      <path d={`${linha} L${L} ${A} L0 ${A} Z`} fill={cor} opacity=".12" />
      <path d={linha} fill="none" stroke={cor} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      <circle cx={ux} cy={uy} r="2.6" fill={cor} />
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
      {parte > 0 && <circle cx="55" cy="55" r={R} fill="none" stroke={cor} strokeWidth="12" strokeLinecap="round" strokeDasharray={`${parte} ${C - parte}`} transform="rotate(-90 55 55)" />}
      <text x="55" y="61" textAnchor="middle" className="ig-rosca-num">{pct}%</text>
    </svg>
  );
}
