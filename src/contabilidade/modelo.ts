import type { ContaContabil, GrupoContabil } from './plano-contabil';

/** Partida dobrada: todo lançamento tem débitos e créditos de igual valor.
 *  Trabalhamos em centavos; nenhum arredondamento entra na conferência. */

export type TipoPartida = 'debito' | 'credito';

export type Partida = {
  conta: string;
  tipo: TipoPartida;
  valorCentavos: number;
  centroCusto?: string;
  fonteRecurso?: string;
};

export type Lancamento = {
  competencia: string; // AAAA-MM
  data: string; // AAAA-MM-DD
  historico: string;
  origem: 'demonstrativo' | 'manual' | 'provisao' | 'depreciacao' | 'encerramento';
  referencia?: string;
  partidas: Partida[];
};

export const COMPETENCIA = /^\d{4}-(0[1-9]|1[0-2])$/;
const DATA = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

export class ErroContabil extends Error {}

const soma = (p: Partida[], tipo: TipoPartida) =>
  p.filter((x) => x.tipo === tipo).reduce((t, x) => t + x.valorCentavos, 0);

/** Recusa o que não pode entrar no livro. A conferência de débito e crédito é a principal. */
export function validarLancamento(l: Lancamento, plano: ContaContabil[]): void {
  if (!COMPETENCIA.test(l.competencia)) throw new ErroContabil('Competência inválida');
  if (!DATA.test(l.data)) throw new ErroContabil('Data inválida');
  if (l.data.slice(0, 7) !== l.competencia) throw new ErroContabil('A data não pertence à competência');
  if (!l.historico.trim()) throw new ErroContabil('O lançamento precisa de histórico');
  if (l.partidas.length < 2) throw new ErroContabil('Um lançamento tem ao menos duas partidas');

  const contas = new Map(plano.map((c) => [c.codigo, c]));
  for (const p of l.partidas) {
    const conta = contas.get(p.conta);
    if (!conta) throw new ErroContabil(`Conta ${p.conta} não existe no plano`);
    if (!conta.aceitaLancamento) throw new ErroContabil(`A conta ${p.conta} é de agrupamento e não recebe lançamento`);
    if (!Number.isInteger(p.valorCentavos) || p.valorCentavos <= 0) throw new ErroContabil('Valor da partida inválido');
  }

  const debitos = soma(l.partidas, 'debito');
  const creditos = soma(l.partidas, 'credito');
  if (debitos === 0) throw new ErroContabil('O lançamento não tem débito');
  if (debitos !== creditos) throw new ErroContabil(`Débito (${debitos}) e crédito (${creditos}) não fecham`);
}

export const totalDoLancamento = (l: Lancamento) => soma(l.partidas, 'debito');

/** Saldo de uma conta pela sua natureza: devedora soma débitos, credora soma créditos. */
export function saldoPorNatureza(conta: ContaContabil, debitos: number, creditos: number): number {
  return conta.natureza === 'devedora' ? debitos - creditos : creditos - debitos;
}

export type LinhaBalancete = {
  codigo: string;
  nome: string;
  nivel: number;
  grupo: GrupoContabil;
  debitos: number;
  creditos: number;
  saldo: number;
  aceitaLancamento: boolean;
};

/** Balancete: saldo de cada conta, com os grupos somando as contas abaixo deles. */
export function montarBalancete(
  plano: ContaContabil[],
  movimento: { conta: string; debitos: number; creditos: number }[],
): LinhaBalancete[] {
  const porConta = new Map(movimento.map((m) => [m.conta, m]));
  return plano
    .map((c) => {
      let debitos = 0;
      let creditos = 0;
      if (c.aceitaLancamento) {
        const m = porConta.get(c.codigo);
        debitos = m?.debitos ?? 0;
        creditos = m?.creditos ?? 0;
      } else {
        for (const [codigo, m] of porConta) {
          if (codigo.startsWith(`${c.codigo}.`)) {
            debitos += m.debitos;
            creditos += m.creditos;
          }
        }
      }
      return {
        codigo: c.codigo,
        nome: c.nome,
        nivel: c.nivel,
        grupo: c.grupo,
        debitos,
        creditos,
        saldo: saldoPorNatureza(c, debitos, creditos),
        aceitaLancamento: c.aceitaLancamento,
      };
    })
    .filter((l) => l.debitos !== 0 || l.creditos !== 0);
}

export type Resultado = {
  receitasSemRestricao: number;
  despesasPorGrupo: { codigo: string; nome: string; valor: number }[];
  totalDespesas: number;
  resultadoOperacional: number;
  resultadoFinanceiro: number;
  outrasReceitas: number;
  superavit: number;
};

/** Demonstração do resultado. Captações com restrição (4.2) não entram: vão ao patrimônio social. */
export function montarResultado(balancete: LinhaBalancete[]): Resultado {
  const saldo = (codigo: string) => balancete.find((l) => l.codigo === codigo)?.saldo ?? 0;
  const receitasSemRestricao = saldo('4.1');
  const grupos = balancete.filter((l) => l.nivel === 2 && l.grupo === 'despesa' && l.codigo !== '5.8');
  const despesasPorGrupo = grupos.map((g) => ({ codigo: g.codigo, nome: g.nome, valor: g.saldo }));
  const totalDespesas = despesasPorGrupo.reduce((t, g) => t + g.valor, 0);
  const resultadoFinanceiro = saldo('4.3') - saldo('5.8');
  const outrasReceitas = saldo('4.4');
  const resultadoOperacional = receitasSemRestricao - totalDespesas;
  return {
    receitasSemRestricao,
    despesasPorGrupo,
    totalDespesas,
    resultadoOperacional,
    resultadoFinanceiro,
    outrasReceitas,
    superavit: resultadoOperacional + resultadoFinanceiro + outrasReceitas,
  };
}

export type Balanco = {
  ativoCirculante: number;
  ativoNaoCirculante: number;
  totalAtivo: number;
  passivoCirculante: number;
  passivoNaoCirculante: number;
  patrimonioSocial: number;
  totalPassivo: number;
  fecha: boolean;
};

/** Balanço patrimonial. O superávit do período entra no patrimônio social. */
export function montarBalanco(balancete: LinhaBalancete[], superavit: number): Balanco {
  const saldo = (codigo: string) => balancete.find((l) => l.codigo === codigo)?.saldo ?? 0;
  const ativoCirculante = saldo('1.1');
  const ativoNaoCirculante = saldo('1.2');
  const passivoCirculante = saldo('2.1');
  const passivoNaoCirculante = saldo('2.2');
  const patrimonioSocial = saldo('2.3') + superavit;
  const totalAtivo = ativoCirculante + ativoNaoCirculante;
  const totalPassivo = passivoCirculante + passivoNaoCirculante + patrimonioSocial;
  return {
    ativoCirculante,
    ativoNaoCirculante,
    totalAtivo,
    passivoCirculante,
    passivoNaoCirculante,
    patrimonioSocial,
    totalPassivo,
    fecha: totalAtivo === totalPassivo,
  };
}
