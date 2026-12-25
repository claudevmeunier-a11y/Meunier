/**
 * O boleto de cada competência, e o que ele revela sobre quem pagou.
 *
 * O demonstrativo traz totais; o boleto traz o valor unitário. Com os dois, duas
 * contas que o sistema não tinha saem por divisão:
 *
 *   pagantes = receita de uma verba ÷ o valor dela no boleto
 *   pontuais = desconto concedido  ÷ o desconto do boleto
 *
 * Em outubro de 2026, quatro verbas independentes (taxa, fundo de reserva,
 * investimento e o aporte das quadras) deram as mesmas 613 unidades, ao centavo,
 * e o desconto deu 581. Essa concordância é o que sustenta o método — e é por
 * isso que ela é medida, e não suposta: `divergencia` abaixo diz o quanto as
 * verbas discordaram entre si, e quem lê decide se confia.
 *
 * Tudo isto vale enquanto a taxa for igual para todas as unidades.
 */

export type BoletoCompetencia = {
  competencia: string; // AAAA-MM
  taxa: number;
  fundoReserva: number;
  investimento: number;
  aporte: number;
  descontoPontualidade: number;
};

/** Os totais do demonstrativo que casam com as verbas do boleto. */
export type ReceitasDaCompetencia = {
  taxa: number;
  fundoReserva: number;
  investimento: number;
  aporte: number;
  desconto: number;
};

export type Adesao = {
  competencia: string;
  /** Unidades que pagaram, pela mediana das verbas que puderam ser divididas. */
  pagantes: number;
  /** Unidades que pagaram dentro do prazo e levaram o desconto. */
  pontuais: number | null;
  /** Cadastradas menos pagantes. Nunca negativo. */
  inadimplentes: number;
  /** Inadimplentes sobre as cadastradas, em percentual. */
  inadimplencia: number;
  /** Pontuais sobre quem pagou, em percentual. */
  pontualidade: number | null;
  /** Maior diferença, em unidades, entre as verbas usadas. Zero é concordância plena. */
  divergencia: number;
  /** Quantas verbas entraram na conta. Com uma só, não há concordância a medir. */
  verbasUsadas: number;
};

const arredondar = (v: number, casas = 1) => {
  const f = 10 ** casas;
  return Math.round(v * f) / f;
};

/**
 * Quantas unidades uma verba implica. Devolve null quando a verba não cobra nada
 * nessa competência: dividir por zero não diria nada, e tratar como zero pagantes
 * seria pior, porque entraria na mediana como se fosse medida.
 */
function unidadesDa(recebido: number, valorNoBoleto: number): number | null {
  if (valorNoBoleto <= 0) return null;
  return recebido / valorNoBoleto;
}

/** A mediana resiste a uma verba que destoa; a média seria puxada por ela. */
function mediana(valores: number[]): number {
  const ordenados = [...valores].sort((a, b) => a - b);
  const meio = Math.floor(ordenados.length / 2);
  return ordenados.length % 2 === 1
    ? ordenados[meio]!
    : (ordenados[meio - 1]! + ordenados[meio]!) / 2;
}

/**
 * Cruza o boleto da competência com o que o demonstrativo recebeu.
 * Sem nenhuma verba divisível, não há o que concluir, e devolve null — melhor
 * que um zero que seria lido como "ninguém pagou".
 */
export function medirAdesao(
  boleto: BoletoCompetencia,
  receitas: ReceitasDaCompetencia,
  unidadesCadastradas: number,
): Adesao | null {
  const estimativas = [
    unidadesDa(receitas.taxa, boleto.taxa),
    unidadesDa(receitas.fundoReserva, boleto.fundoReserva),
    unidadesDa(receitas.investimento, boleto.investimento),
    unidadesDa(receitas.aporte, boleto.aporte),
  ].filter((v): v is number => v !== null);

  if (estimativas.length === 0) return null;

  const pagantes = Math.round(mediana(estimativas));
  const divergencia = arredondar(Math.max(...estimativas) - Math.min(...estimativas), 2);

  const pontuaisBrutos = unidadesDa(receitas.desconto, boleto.descontoPontualidade);
  const pontuais = pontuaisBrutos === null ? null : Math.round(pontuaisBrutos);

  // Mais pagantes que unidades cadastradas significa atrasados de outros meses
  // entrando nesta conta. Aí não há inadimplentes a contar, e não se inventa um
  // número negativo.
  const inadimplentes = Math.max(0, unidadesCadastradas - pagantes);

  return {
    competencia: boleto.competencia,
    pagantes,
    pontuais,
    inadimplentes,
    inadimplencia: unidadesCadastradas > 0 ? arredondar((inadimplentes / unidadesCadastradas) * 100) : 0,
    pontualidade: pontuais !== null && pagantes > 0 ? arredondar((pontuais / pagantes) * 100) : null,
    divergencia,
    verbasUsadas: estimativas.length,
  };
}

/** O que a unidade recebe para pagar, cheio e com o desconto. */
export function valoresDoBoleto(b: BoletoCompetencia) {
  const cheio = b.taxa + b.fundoReserva + b.investimento + b.aporte;
  return {
    cheio,
    comDesconto: cheio - b.descontoPontualidade,
    /** Taxa e investimento: o que de fato paga a operação, como o painel a conta. */
    operacaoCheio: b.taxa + b.investimento,
    /**
     * A mesma parcela, já com o desconto. O desconto é concedido sobre taxa,
     * fundo de reserva e investimento juntos, então aqui entra a fatia que cabe
     * a taxa e investimento — e não o desconto inteiro.
     */
    operacaoComDesconto:
      b.taxa + b.fundoReserva + b.investimento > 0
        ? (b.taxa + b.investimento) *
          (1 - b.descontoPontualidade / (b.taxa + b.fundoReserva + b.investimento))
        : b.taxa + b.investimento,
  };
}

/**
 * As verbas do demonstrativo que casam com as do boleto, em valor bruto.
 *
 * Bruto é o que importa aqui: o desconto de pontualidade vem em linha própria e
 * é ele que diz quantas unidades foram pontuais. Se a taxa já viesse líquida, a
 * divisão não daria um número inteiro de unidades e o método não fecharia. Pelo
 * mesmo motivo as taxas em atraso ficam de fora: são de competências passadas.
 */
export function receitasParaBoleto(receitas: { nome: string; valor: number }[]): ReceitasDaCompetencia {
  const soma = (nomes: readonly string[]) =>
    receitas.filter((r) => nomes.includes(r.nome)).reduce((t, r) => t + r.valor, 0);
  return {
    taxa: soma(['Taxa associativa do mês']),
    fundoReserva: soma(['Contribuição ao Fundo de Reserva']),
    investimento: soma(['Fundo de investimento']),
    aporte: soma(['Aporte', 'Taxa extraordinária']),
    // Vem negativo no demonstrativo, porque reduz a receita.
    desconto: Math.abs(soma(['Desconto de pontualidade'])),
  };
}

/** A adesão de um recorte inteiro, somando as competências que ele cobre. */
export type AdesaoDoPeriodo = {
  /** Boletos que ficaram em aberto, somados mês a mês. */
  inadimplentes: number;
  /** Unidades pagantes por mês, em média. */
  pagantes: number;
  /** Inadimplentes sobre os boletos emitidos no período, em percentual. */
  inadimplencia: number;
};

/**
 * Soma as adesões do recorte.
 *
 * A taxa é sobre o total de boletos emitidos no período — inadimplentes somados
 * dividido por unidades vezes meses —, e não a média das taxas mensais. As duas
 * dão o mesmo número enquanto o número de unidades não muda, mas só esta
 * continua certa quando ele mudar, e é a que o leitor refaz: tantos boletos em
 * aberto, de tantos emitidos.
 */
export function somarAdesoes(adesoes: Adesao[], unidadesCadastradas: number): AdesaoDoPeriodo | null {
  if (adesoes.length === 0) return null;
  const inadimplentes = adesoes.reduce((s, a) => s + a.inadimplentes, 0);
  const emitidos = unidadesCadastradas * adesoes.length;
  return {
    inadimplentes,
    pagantes: Math.round(adesoes.reduce((s, a) => s + a.pagantes, 0) / adesoes.length),
    inadimplencia: emitidos > 0 ? arredondar((inadimplentes / emitidos) * 100) : 0,
  };
}
