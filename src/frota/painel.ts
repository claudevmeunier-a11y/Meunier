import type { LancamentoImportado } from './drivvo';

export type Lancamento = Omit<LancamentoImportado, 'descricao'>;
export type Mes = { mes: string; abastecimento: number; despesa: number; servico: number };
export type Painel = {
  registros: number; inicio: string | null; fim: string | null;
  custo: number; receita: number; saldo: number; distancia: number;
  custoPorDia: number; custoPorMedida: number; receitaPorDia: number; receitaPorMedida: number; mediaDiaria: number;
  meses: Mes[];
};

const somarMeses = (mes: string, n: number) => {
  const [a, m] = mes.split('-').map(Number);
  return new Date(Date.UTC(a, m - 1 + n, 1)).toISOString().slice(0, 7);
};

/** Indicadores do painel de um veículo. No gráfico, compra parcelada entra no mês de cada parcela. */
export function montarPainel(lancamentos: readonly Lancamento[]): Painel {
  const datas = lancamentos.map((l) => l.data).sort();
  const inicio = datas[0] ?? null;
  const fim = datas.at(-1) ?? null;
  const dias = inicio && fim ? Math.round((Date.parse(fim) - Date.parse(inicio)) / 86_400_000) + 1 : 0;
  let custo = 0;
  let receita = 0;
  const porMes = new Map<string, Mes>();
  for (const l of lancamentos) {
    if (l.tipo === 'receita') { receita += l.valor; continue; }
    if (l.tipo === 'leitura') continue;
    custo += l.valor;
    if (!l.valor) continue;
    const primeiro = (l.parcelas > 1 && l.primeiraParcela ? l.primeiraParcela : l.data).slice(0, 7);
    for (let i = 0; i < l.parcelas; i++) {
      const mes = somarMeses(primeiro, i);
      const m = porMes.get(mes) ?? { mes, abastecimento: 0, despesa: 0, servico: 0 };
      m[l.tipo] += l.valor / l.parcelas;
      porMes.set(mes, m);
    }
  }
  const medicoes = lancamentos.map((l) => l.medicao).filter((v) => v > 0);
  const distancia = medicoes.length ? Math.round((Math.max(...medicoes) - Math.min(...medicoes)) * 10) / 10 : 0;
  const por = (v: number, divisor: number) => (divisor > 0 ? v / divisor : 0);
  return {
    registros: lancamentos.length, inicio, fim, custo, receita, saldo: receita - custo, distancia,
    custoPorDia: por(custo, dias), custoPorMedida: por(custo, distancia),
    receitaPorDia: por(receita, dias), receitaPorMedida: por(receita, distancia),
    mediaDiaria: por(distancia, dias),
    meses: [...porMes.values()].sort((a, b) => a.mes.localeCompare(b.mes)),
  };
}

/** Exibe a natureza do resultado sem sinal negativo e sem alterar o saldo contábil. */
export function resultadoLiquido(p: Painel): { titulo: 'Custo líquido' | 'Receita líquida'; total: number; porDia: number; porMedida: number } {
  const saldoCentavos = Math.round(p.saldo * 100);
  return {
    titulo: saldoCentavos > 0 ? 'Receita líquida' : 'Custo líquido',
    total: Math.abs(saldoCentavos) / 100,
    porDia: saldoCentavos === 0 ? 0 : Math.abs(p.receitaPorDia - p.custoPorDia),
    porMedida: saldoCentavos === 0 ? 0 : Math.abs(p.receitaPorMedida - p.custoPorMedida),
  };
}
