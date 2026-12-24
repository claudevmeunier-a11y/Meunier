/**
 * Leitura de caixa: quando o dinheiro andou.
 *
 * O painel por competência responde se a taxa cobre o custeio. Esta leitura
 * responde outra coisa: se o dinheiro está na conta quando a despesa vence.
 * Uma compra parcelada entra inteira na competência e sai do caixa aos poucos;
 * o 13º é provisionado o ano todo e sai de uma vez. Por isso um mês pode fechar
 * bem na competência e mal no caixa, sem que nenhum dos dois esteja errado.
 */

export type LancamentoCaixa = {
  data: string;
  situacao: 'movimento' | 'cheque' | 'compromisso';
  debito: number;
  credito: number;
};

export type MesCaixa = {
  /** Primeiro dia do mês, como as competências do resto do sistema. */
  competencia: string;
  entradas: number;
  saidas: number;
  /** Entradas menos saídas: o que o mês gerou ou consumiu de caixa. */
  resultado: number;
  /** Saldo ao fim do mês, partindo da abertura do exercício. */
  saldo: number;
};

export type Caixa = {
  meses: MesCaixa[];
  /** Saldo com que o exercício começou. */
  abertura: number;
  /** Saldo depois do último mês apurado. */
  saldoAtual: number;
  /** Emitido ou prometido e ainda não pago: sai do caixa, mas ainda não saiu. */
  aPagar: number;
  /** Saldo menos o que já está comprometido. É este que diz se a conta aperta. */
  saldoLivre: number;
  /** Média de saídas dos meses apurados. */
  saidaMensalMedia: number;
  /**
   * Quantos meses o saldo livre cobre, no ritmo médio de saídas. Null quando
   * não há saídas para comparar.
   */
  mesesDeFolga: number | null;
  /** O trimestre que mais consumiu caixa, para não passar despercebido. */
  piorTrimestre: { de: string; ate: string; resultado: number } | null;
};

const centavos = (v: number) => Math.round(v * 100);
const reais = (c: number) => c / 100;

/** Agrupa por mês e acumula o saldo a partir da abertura. */
export function montarCaixa(lancamentos: LancamentoCaixa[], abertura: number): Caixa {
  const porMes = new Map<string, { entradas: number; saidas: number }>();
  let aPagarC = 0;

  for (const l of lancamentos) {
    if (l.situacao !== 'movimento') {
      // Cheque em aberto e compromisso a pagar ainda não mexeram no saldo.
      aPagarC += centavos(l.debito) - centavos(l.credito);
      continue;
    }
    const mes = `${l.data.slice(0, 7)}-01`;
    const atual = porMes.get(mes) ?? { entradas: 0, saidas: 0 };
    atual.entradas += centavos(l.credito);
    atual.saidas += centavos(l.debito);
    porMes.set(mes, atual);
  }

  let saldoC = centavos(abertura);
  const meses: MesCaixa[] = [...porMes.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([competencia, { entradas, saidas }]) => {
      saldoC += entradas - saidas;
      return {
        competencia,
        entradas: reais(entradas),
        saidas: reais(saidas),
        resultado: reais(entradas - saidas),
        saldo: reais(saldoC),
      };
    });

  const saidaMediaC = meses.length
    ? Math.round(meses.reduce((s, m) => s + centavos(m.saidas), 0) / meses.length)
    : 0;
  const saldoLivreC = saldoC - aPagarC;

  return {
    meses,
    abertura,
    saldoAtual: reais(saldoC),
    aPagar: reais(aPagarC),
    saldoLivre: reais(saldoLivreC),
    saidaMensalMedia: reais(saidaMediaC),
    // Saldo negativo não "cobre" mês nenhum: zero é a resposta honesta.
    mesesDeFolga: saidaMediaC > 0 ? Math.max(0, saldoLivreC) / saidaMediaC : null,
    piorTrimestre: piorTrimestre(meses),
  };
}

/** A pior janela de três meses seguidos, que é onde o aperto se forma. */
export function piorTrimestre(meses: MesCaixa[]): Caixa['piorTrimestre'] {
  if (meses.length < 3) return null;
  let pior: Caixa['piorTrimestre'] = null;
  for (let i = 0; i + 3 <= meses.length; i += 1) {
    const janela = meses.slice(i, i + 3);
    const resultado = reais(janela.reduce((s, m) => s + centavos(m.resultado), 0));
    if (!pior || resultado < pior.resultado) {
      pior = { de: janela[0].competencia, ate: janela[2].competencia, resultado };
    }
  }
  return pior;
}

/**
 * Diferença entre as duas leituras no mesmo mês. Um número só não diz nada;
 * o que informa é o tamanho e o sinal da distância entre eles.
 */
export function distanciaDasLeituras(
  resultadoCompetencia: number,
  resultadoCaixa: number,
): { diferenca: number; sentido: 'caixa_pior' | 'caixa_melhor' | 'iguais' } {
  const d = centavos(resultadoCaixa) - centavos(resultadoCompetencia);
  return {
    diferenca: reais(Math.abs(d)),
    sentido: d < -100 ? 'caixa_pior' : d > 100 ? 'caixa_melhor' : 'iguais',
  };
}

/**
 * Pagamentos de folha trazem o nome do funcionário e o valor dele no histórico.
 * O caixa precisa do valor, não de quem recebeu: guardar os dois juntos exporia
 * o salário de cada um a todo mundo que pode ver o caixa. O tipo do pagamento
 * fica; o nome sai. Quem precisa do individual usa a folha, com acesso próprio.
 */
const FOLHA: [RegExp, string][] = [
  [/adiantamento\s+de\s+sal[áa]rio/i, 'Adiantamento de salário'],
  [/13[ºo°]?\.?\s*sal[áa]rio/i, 'Décimo terceiro'],
  [/f[ée]rias\s+de\s+funcion[áa]rio/i, 'Férias'],
  // O rodapé da página se intromete no meio da frase no PDF da administradora
  // ("SALÁRIO CONF. : p FOLHA PAGTO"), então o par de palavras basta.
  [/sal[áa]rio\s+conf\b/i, 'Salário'],
  [/rescis[ãa]o|verbas?\s+rescis[óo]ri/i, 'Rescisão'],
  [/pens[ãa]o\s+aliment/i, 'Pensão alimentícia'],
  [/\babono\b/i, 'Abono'],
];

/** Devolve o histórico sem o nome, quando o lançamento é de folha. */
export function historicoSemPessoa(historico: string): string {
  for (const [padrao, rotulo] of FOLHA) {
    if (padrao.test(historico)) {
      // Mantém a competência citada, que é o que distingue um mês do outro.
      // Só um mês de verdade: "13O.SALARIO/2026" não vira a competência 13/2026.
      const mes = historico.match(/\b(0[1-9]|1[0-2])\/(\d{4})\b/);
      return mes ? `${rotulo} — ${mes[1]}/${mes[2]}` : rotulo;
    }
  }
  return historico;
}
