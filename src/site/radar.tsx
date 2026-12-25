import './radar.css';

/**
 * Peças do Radar financeiro. Ficam aqui, e não em infograficos.tsx, porque
 * supõem a superfície escura da tela: só fazem sentido dentro de `.rf`.
 */

/** Barra com o nome e o valor em cima e o percentual fora dela, à direita. */
export function BarraValor({
  nome,
  valor,
  participacao,
  cor,
  formatar,
  casas = 1,
}: {
  nome: string;
  valor: number;
  /** De 0 a 100. É o que sai escrito; a largura vem de `preenchimento`. */
  participacao: number;
  cor: string;
  formatar: (v: number) => string;
  casas?: 0 | 1;
}) {
  return (
    <div className="rf-lin">
      <div className="rf-lin-topo"><span>{nome}</span><b>{formatar(valor)}</b></div>
      <div className="rf-trilho" style={{ ['--rf-cor' as string]: cor }}>
        <span><i style={{ width: `${Math.max(0, Math.min(100, participacao))}%` }} /></span>
        <em>{participacao.toFixed(casas).replace('.', ',')}%</em>
      </div>
    </div>
  );
}

/** Como BarraValor, mas a largura é relativa à maior do grupo, não ao total. */
export function BarraRelativa({
  nome,
  valor,
  participacao,
  maior,
  cor,
  formatar,
}: {
  nome: string;
  valor: number;
  participacao: number;
  maior: number;
  cor: string;
  formatar: (v: number) => string;
}) {
  const largura = maior > 0 ? (valor / maior) * 100 : 0;
  return (
    <div className="rf-lin">
      <div className="rf-lin-topo"><span>{nome}</span><b>{formatar(valor)}</b></div>
      <div className="rf-trilho" style={{ ['--rf-cor' as string]: cor }}>
        <span><i style={{ width: `${Math.max(0, Math.min(100, largura))}%` }} /></span>
        <em>{participacao.toFixed(1).replace('.', ',')}%</em>
      </div>
    </div>
  );
}

export type MesConfronto = { rotulo: string; receita: number; custeio: number; cobertura: number | null };

/**
 * Receita e custeio lado a lado, um par por mês, com a cobertura escrita acima.
 * O custeio muda de cor quando passa da receita: é a leitura que importa, e ela
 * não depende de comparar duas alturas parecidas.
 */
export function ColunasDoMes({ meses, titulo }: { meses: MesConfronto[]; titulo: string }) {
  if (meses.length === 0) return null;
  const maximo = Math.max(...meses.map((m) => Math.max(m.receita, m.custeio))) * 1.1 || 1;
  const largura = 700;
  const altura = 190;
  const margem = 26;
  const passo = (largura - margem) / meses.length;
  const barra = passo * 0.3;

  return (
    <svg viewBox={`0 0 ${largura} ${altura + 22}`} className="rf-mes" role="img" aria-label={titulo}>
      {[0.25, 0.5, 0.75, 1].map((f) => (
        <line key={f} className="rf-malha" x1={margem} x2={largura} y1={altura - altura * f} y2={altura - altura * f} />
      ))}
      {meses.map((m, i) => {
        const x = margem + i * passo + passo * 0.12;
        const hr = (m.receita / maximo) * altura;
        const hc = (m.custeio / maximo) * altura;
        const falta = m.custeio > m.receita;
        return (
          <g key={m.rotulo}>
            <rect x={x} y={altura - hr} width={barra} height={hr} rx={2} fill="var(--rf-verde)" />
            <rect
              x={x + barra + 2}
              y={altura - hc}
              width={barra}
              height={hc}
              rx={2}
              fill={falta ? 'var(--rf-vermelho)' : 'var(--rf-ouro)'}
            />
            {m.cobertura !== null && (
              <text className="rf-cob" x={x + barra + 1} y={altura - Math.max(hr, hc) - 6}>
                {Math.round(m.cobertura)}%
              </text>
            )}
            <text className="rf-eixo" x={x + barra + 1} y={altura + 14}>{m.rotulo}</text>
          </g>
        );
      })}
      <line className="rf-base" x1={margem} x2={largura} y1={altura} y2={altura} />
    </svg>
  );
}
