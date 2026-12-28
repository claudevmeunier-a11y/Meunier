'use client';

import { useRef, useState, type CSSProperties } from 'react';
import type { Mes } from '@/src/frota/painel';
import '@/src/site/infograficos.css';

const SERIES = [['abastecimento', 'Abastecimento'], ['despesa', 'Despesa'], ['servico', 'Serviço']] as const;
const reais = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const mesBr = (m: string) => `${m.slice(5)}/${m.slice(0, 4)}`;
const total = (m: Mes) => SERIES.reduce((s, [chave]) => s + m[chave], 0);

export function GraficoCustos({ meses }: { meses: Mes[] }) {
  const maior = Math.max(0, ...meses.map(total));
  const escala = maior || 1;
  const area = useRef<HTMLDivElement>(null);
  const [ativo, setAtivo] = useState<{ mes: string; x: number } | null>(null);
  const selecionado = meses.find((m) => m.mes === ativo?.mes);

  function mostrar(m: Mes, alvo: HTMLElement) {
    const limites = area.current?.getBoundingClientRect();
    const coluna = alvo.getBoundingClientRect();
    if (limites) setAtivo({ mes: m.mes, x: coluna.left + coluna.width / 2 - limites.left });
  }

  return (
    <section className="perfis-bloco frota-grafico-cartao" aria-labelledby="frota-grafico">
      <header className="perfis-faixa"><h2 id="frota-grafico">Gráfico de custos</h2></header>
      <div className="perfis-corpo">
        <div className="frota-grafico-topo">
          <p className="perfis-papel">Maior mês: <strong>{reais(maior)}</strong></p>
          <ul className="frota-legenda">
            {SERIES.map(([s, r]) => <li key={s}><span className={`frota-${s}`} aria-hidden="true" />{r}</li>)}
          </ul>
        </div>
        <div className="frota-grafico-area" ref={area} onPointerLeave={() => setAtivo(null)}>
          <ol className="frota-grafico" onScroll={() => setAtivo(null)}>
            {meses.map((m, i) => (
              <li key={m.mes}>
                <button type="button" className="frota-coluna" data-ativo={ativo?.mes === m.mes ? 'sim' : undefined}
                  aria-label={`${mesBr(m.mes)}: ${SERIES.map(([s, r]) => `${r}: ${reais(m[s])}`).join('; ')}; Total: ${reais(total(m))}`}
                  onPointerEnter={(e) => { if (e.pointerType === 'mouse') mostrar(m, e.currentTarget); }}
                  onFocus={(e) => mostrar(m, e.currentTarget)}
                  onBlur={() => setAtivo(null)}
                  onClick={(e) => mostrar(m, e.currentTarget)}
                  onKeyDown={(e) => { if (e.key === 'Escape') setAtivo(null); }}>
                  <span className="frota-barra" aria-hidden="true">
                    <span className="frota-pilha ig-barra-sobe" style={{ height: `${(total(m) / escala) * 100}%`, '--ig-i': Math.min(i, 12) } as CSSProperties}>
                      {SERIES.map(([s]) => m[s] > 0 && <span key={s} className={`frota-${s}`} style={{ flexGrow: m[s] }} />)}
                    </span>
                  </span>
                  <span className="frota-mes">{m.mes.slice(5)}/{m.mes.slice(2, 4)}</span>
                </button>
              </li>
            ))}
          </ol>
          {selecionado && ativo && (
            <div className="frota-tooltip" aria-hidden="true" style={{ '--frota-x': `${ativo.x}px` } as CSSProperties}>
              <strong>{mesBr(selecionado.mes)}</strong>
              <dl>
                {SERIES.map(([s, r]) => <div key={s}><dt><i className={`frota-${s}`} />{r}</dt><dd>{reais(selecionado[s])}</dd></div>)}
                <div className="frota-tooltip-total"><dt>Total</dt><dd>{reais(total(selecionado))}</dd></div>
              </dl>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
