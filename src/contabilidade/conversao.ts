import type { DadosDemonstrativo } from '../financeiro/modelo';
import type { LinhaDePara } from '../financeiro/plano';
import { DE_PARA } from '../financeiro/plano';
import type { Lancamento, Partida } from './modelo';

/** Converte o demonstrativo da contabilidade em lançamentos de partida dobrada,
 *  aplicando as correções que o relatório de caixa não faz:
 *  obra vira imobilizado, captação com restrição vai ao patrimônio social,
 *  retenção vira obrigação a recolher e amortização baixa o passivo. */

const CAIXA = '1.1.1.02'; // Bancos conta movimento

/** Conta gerencial (de-para do financeiro) para conta contábil. */
const CONTABIL: Record<string, string> = {
  '3.1.01': '5.1.1.01', '3.1.02': '5.1.1.02', '3.1.03': '5.1.1.03', '3.1.04': '5.1.2.01',
  '3.1.05': '5.1.2.05', '3.1.06': '5.1.1.04', '3.1.11': '5.1.3.01', '3.1.12': '5.1.3.02',
  '3.1.13': '5.1.3.03', '3.1.14': '2.1.3.06', '3.1.21': '5.2.1.01', '3.1.22': '5.2.1.02',
  '3.1.23': '5.2.1.03', '3.1.24': '5.2.1.04', '3.1.25': '5.2.1.05', '3.1.26': '5.2.2.01',
  '3.1.31': '5.3.1.01', '3.1.32': '5.3.1.02', '3.1.33': '5.3.1.03', '3.1.34': '5.3.1.04',
  '3.1.35': '5.3.1.05', '3.1.36': '5.3.1.06', '3.1.37': '5.3.1.07', '3.1.38': '5.3.2',
  '3.1.39': '5.6.4.01', '3.1.41': '5.4.1.01', '3.1.42': '5.4.1.02', '3.1.43': '5.4.1.03',
  '3.1.44': '5.4.1.04', '3.1.51': '5.5.1.01', '3.1.52': '5.5.1.02', '3.1.53': '5.5.1.03',
  '3.1.61': '5.6.1.01', '3.1.62': '5.6.1.02', '3.1.63': '5.6.1.03', '3.1.64': '5.6.2.01',
  '3.1.65': '5.6.3.01', '3.1.66': '5.6.3.02', '3.1.67': '5.6.2.02', '3.1.68': '5.6.2.03',
  '3.1.69': '5.6.2.04', '3.1.71': '5.7.1.01', '3.1.72': '5.7.1.02', '3.1.81': '5.8.1.01',
  '3.1.82': '5.8.1.02', '3.1.83': '5.8.1.03', '3.2.01': '1.2.2.09', '3.2.02': '1.2.2.04',
  '3.2.03': '1.2.2.06', '3.2.04': '1.2.2.05', '3.2.05': '1.2.2.07', '3.3.01': '2.1.4.01',
  '3.4.01': '4.4.1', '3.4.02': '2.1.5.02', '3.4.03': '4.4.2', '3.9.99': '5.9.9.99',
};

/** Receita do demonstrativo para conta contábil. Captação com restrição vai ao fundo. */
const RECEITA: Record<string, string> = {
  'Taxa associativa do mês': '4.1.1.01',
  'Desconto de pontualidade': '4.1.1.02',
  'Taxas em atraso recebidas': '4.1.1.03',
  'Juros de cobrança': '4.1.2.01',
  'Multas de cobrança': '4.1.2.02',
  'Atualização monetária': '4.1.2.03',
  'Locação do Golden Gourmet e quiosques': '4.1.3.01',
  'Locação de espaço comercial': '4.1.3.02',
  'Aporte': '4.2.3',
  // Nome antigo, ainda presente nos demonstrativos já gravados.
  'Taxa extraordinária': '4.2.3',
  'Contribuição ao Fundo de Reserva': '4.2.1',
  'Fundo de investimento': '4.2.2',
  'Rendimento das aplicações': '4.3.1',
  'Rendimento do Fundo de Reserva': '4.3.2',
  'Rendimento do fundo do 13º': '4.3.2',
  'Indenização de seguro': '4.4.1',
  'Honorários advocatícios a repassar': '2.1.5.03',
  // Par da conta acima: o repasse ao escritório baixa a mesma obrigação, com sinal negativo.
  'Honorários advocatícios repassados': '2.1.5.03',
  // Juros de cobrança vêm em linha própria, então estes são da conta bancária, não de mora.
  'Juros recebidos': '4.3.1',
  'Recuperação de custas advocatícias': '4.4.2',
  'Recuperação de despesas': '4.4.2',
  // Cobranças por serviço prestado ao associado, na mesma natureza das taxas de obra e mudança.
  'Tags e cartões de acesso': '4.1.3.03',
  'Taxa de análise de projetos': '4.1.3.03',
  // Cessão de espaço para anúncio.
  'Publicidade': '4.1.3.02',
  // Sem destinação definida em assembleia: entram como eventuais, não como captação com restrição.
  'Arrecadação para eventos': '4.4.3',
  'Créditos e outros': '4.4.3',
};

const centavos = (v: number) => Math.round(v * 100);
const ultimoDia = (competencia: string) => {
  const [ano, mes] = competencia.split('-').map(Number);
  return `${competencia}-${String(new Date(Date.UTC(ano!, mes!, 0)).getUTCDate()).padStart(2, '0')}`;
};

export type ResultadoConversao = { lancamentos: Lancamento[]; semDestino: string[] };

export function converterDemonstrativo(
  competencia: string,
  dados: DadosDemonstrativo,
  dePara: LinhaDePara[] = DE_PARA,
): ResultadoConversao {
  const mapa = new Map(dePara.map((l) => [l.contaOrigem.trim(), l]));
  const data = ultimoDia(competencia);
  const semDestino = new Set<string>();
  const lancamentos: Lancamento[] = [];

  // Despesas: uma partida por conta de destino, contra a conta corrente.
  const porConta = new Map<string, { valor: number; centroCusto: string }>();
  for (const grupo of dados.despesas) {
    for (const item of grupo.itens) {
      const nome = item.nome.trim();
      const destino = mapa.get(`${grupo.nome.trim()}|${nome}`) ?? mapa.get(nome);
      if (!destino) semDestino.add(nome);
      const gerencial = destino?.codigoDestino ?? '3.9.99';
      const conta = CONTABIL[gerencial] ?? '5.9.9.99';
      const atual = porConta.get(conta);
      const valor = (atual?.valor ?? 0) + centavos(item.valor);
      porConta.set(conta, { valor, centroCusto: destino?.centroCustoPadrao ?? 'CC99' });
    }
  }

  const partidasDespesa: Partida[] = [];
  let totalDespesa = 0;
  for (const [conta, { valor, centroCusto }] of porConta) {
    if (valor === 0) continue;
    partidasDespesa.push({ conta, tipo: 'debito', valorCentavos: valor, centroCusto });
    totalDespesa += valor;
  }
  if (totalDespesa > 0) {
    partidasDespesa.push({ conta: CAIXA, tipo: 'credito', valorCentavos: totalDespesa });
    lancamentos.push({
      competencia,
      data,
      historico: `Despesas da competência ${competencia}`,
      origem: 'demonstrativo',
      referencia: `despesas-${competencia}`,
      partidas: partidasDespesa,
    });
  }

  // Receitas: crédito na conta de receita ou de fundo, débito na conta corrente.
  // O desconto de pontualidade é redutora: entra como débito.
  const partidasReceita: Partida[] = [];
  let liquido = 0;
  for (const r of dados.receitas) {
    const conta = RECEITA[r.nome.trim()];
    if (!conta) {
      semDestino.add(r.nome.trim());
      continue;
    }
    const valor = centavos(r.valor);
    if (valor === 0) continue;
    if (valor < 0) {
      partidasReceita.push({ conta, tipo: 'debito', valorCentavos: -valor });
      liquido += valor;
    } else {
      partidasReceita.push({ conta, tipo: 'credito', valorCentavos: valor });
      liquido += valor;
    }
  }
  if (liquido !== 0) {
    partidasReceita.push({
      conta: CAIXA,
      tipo: liquido > 0 ? 'debito' : 'credito',
      valorCentavos: Math.abs(liquido),
    });
    lancamentos.push({
      competencia,
      data,
      historico: `Receitas da competência ${competencia}`,
      origem: 'demonstrativo',
      referencia: `receitas-${competencia}`,
      partidas: partidasReceita,
    });
  }

  return { lancamentos, semDestino: [...semDestino].sort() };
}
