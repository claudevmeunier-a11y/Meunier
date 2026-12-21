'use client';
import { useState } from 'react';
const MESES = ['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez'];

export function GraficoVisitas({ registros, anoAtual }: { registros: { ano: number; mes: number; total: number }[]; anoAtual: number }) {
  const [ano, setAno] = useState(anoAtual);
  const anos = [...new Set([anoAtual, ...registros.map((r) => r.ano)])].sort((a,b) => b-a);
  const valores = MESES.map((_, i) => registros.find((r) => r.ano === ano && r.mes === i + 1)?.total ?? 0);
  const total = valores.reduce((a,b) => a+b, 0);
  const max = Math.max(1, ...valores);
  return (
    <section className="perfis-bloco portal-bloco ft-grafico" aria-labelledby="visitas-mensais">
      <header className="ft-grafico-topo">
        <h2 id="visitas-mensais">Evolução mensal de visitas</h2>
        <label className="ft-grafico-ano">Ano <select value={ano} onChange={(evt) => setAno(Number(evt.target.value))}>{anos.map((a) => <option key={a} value={a}>{a}</option>)}</select></label>
      </header>
      <p className="ft-grafico-legenda">Visitas realizadas · {total} no ano</p>
      <div className="ft-grafico-barras" role="list" aria-label={`Visitas realizadas por mês de ${ano}`}>
        {MESES.map((mes, i) => <div key={mes} className="ft-grafico-coluna" role="listitem" aria-label={`${mes}: ${valores[i]} visitas`}>
          <div className="ft-grafico-trilho"><div className="ft-grafico-barra" style={{ height: `${100 * valores[i]! / max}%` }}><span>{valores[i]}</span></div></div><span className="ft-grafico-mes">{mes}</span>
        </div>)}
      </div>
      {!total && <p className="ft-grafico-legenda">Nenhuma visita registrada como realizada neste ano.</p>}
    </section>
  );
}
