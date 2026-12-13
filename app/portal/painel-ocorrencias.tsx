'use client';

import { useMemo, useState } from 'react';

export type LinhaPainel = { mes: string; tipo: string; categoria: string; n: number };

type Props = {
  linhas: LinhaPainel[];
  meses: string[]; // AAAA-MM, do mais antigo ao mais recente (12 meses)
  rotulosTipo: Record<string, string>;
  rotulosCategoria: Record<string, string>;
};

const CLASSE_TIPO: Record<string, string> = {
  reclamacao: 'grafico-reclamacao', sugestao: 'grafico-sugestao', elogio: 'grafico-elogio', manutencao: 'grafico-manutencao',
};

const formatarMes = (mes: string) => mes.split('-').reverse().join('/');

export function PainelOcorrencias({ linhas, meses, rotulosTipo, rotulosCategoria }: Props) {
  const [tipo, setTipo] = useState<string>('todos');
  const [categoria, setCategoria] = useState<string>('todas');
  const [periodo, setPeriodo] = useState<number>(12);
  const [agrupar, setAgrupar] = useState<'mes' | 'assunto'>('mes');

  const dados = useMemo(() => {
    const mesesVisiveis = new Set(meses.slice(-periodo));
    const filtradas = linhas.filter((l) =>
      mesesVisiveis.has(l.mes) &&
      (tipo === 'todos' || l.tipo === tipo) &&
      (categoria === 'todas' || l.categoria === categoria));
    const colunas: { rotulo: string; valor: number }[] = agrupar === 'mes'
      ? meses.slice(-periodo).map((m) => ({
          rotulo: formatarMes(m),
          valor: filtradas.filter((l) => l.mes === m).reduce((s, l) => s + l.n, 0),
        }))
      : Object.keys(rotulosCategoria)
          .filter((c) => categoria === 'todas' || c === categoria)
          .map((c) => ({
            rotulo: rotulosCategoria[c],
            valor: filtradas.filter((l) => l.categoria === c).reduce((s, l) => s + l.n, 0),
          }));
    const total = colunas.reduce((s, c) => s + c.valor, 0);
    const maior = colunas.reduce<{ rotulo: string; valor: number } | null>((a, c) => (c.valor > 0 && (!a || c.valor > a.valor) ? c : a), null);
    const max = Math.max(1, ...colunas.map((c) => c.valor));
    return { colunas, total, maior, max };
  }, [linhas, meses, periodo, tipo, categoria, agrupar, rotulosCategoria]);

  const classeBarra = tipo === 'todos' ? 'grafico-elogio' : (CLASSE_TIPO[tipo] ?? 'grafico-elogio');

  return (
    <div className="painel-interativo">
      <div className="painel-controles">
        <label>Tipo
          <select value={tipo} onChange={(e) => setTipo(e.target.value)}>
            <option value="todos">Todos</option>
            {Object.entries(rotulosTipo).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>
        <label>Assunto
          <select value={categoria} onChange={(e) => setCategoria(e.target.value)}>
            <option value="todas">Todos</option>
            {Object.entries(rotulosCategoria).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>
        <label>Período
          <select value={periodo} onChange={(e) => setPeriodo(Number(e.target.value))}>
            <option value={3}>Últimos 3 meses</option>
            <option value={6}>Últimos 6 meses</option>
            <option value={12}>Últimos 12 meses</option>
          </select>
        </label>
        <fieldset className="painel-agrupar">
          <legend>Agrupar por</legend>
          <label><input type="radio" name="agrupar" checked={agrupar === 'mes'} onChange={() => setAgrupar('mes')} /> Mês</label>
          <label><input type="radio" name="agrupar" checked={agrupar === 'assunto'} onChange={() => setAgrupar('assunto')} /> Assunto</label>
        </fieldset>
      </div>

      <p className="painel-resumo" aria-live="polite">
        Total: <strong>{dados.total}</strong>
        {dados.maior ? <> · Maior: <strong>{dados.maior.rotulo}</strong> ({dados.maior.valor})</> : ' · Nenhum registro com estes filtros.'}
      </p>

      <div className="grafico-barras" role="img" aria-label={`Gráfico de registros, total ${dados.total}`}>
        {dados.colunas.map((c) => (
          <div className="grafico-coluna" key={c.rotulo}>
            <div className="grafico-grupo">
              <span
                className={`grafico-barra ${classeBarra}`}
                style={{ height: `${Math.round((c.valor / dados.max) * 100)}%` }}
                title={`${c.rotulo}: ${c.valor}`}
              >
                {c.valor > 0 ? c.valor : ''}
              </span>
            </div>
            <span className="grafico-mes">{c.rotulo}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
