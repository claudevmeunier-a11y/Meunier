import type { DadosDemonstrativo, LinhaDemonstrativo } from './modelo';
import { CONTA_A_CLASSIFICAR, DE_PARA, PLANO_CONTAS } from './plano';
import type { Bloco, ContaPlano, LinhaDePara } from './plano';

/** Reclassificação do demonstrativo da contabilidade pela estrutura da Associação.
 *  A contabilidade mantém o plano dela; aqui o nome da conta é traduzido pelo de-para.
 *  Conta sem destino não é erro silencioso: vai para "A classificar" e vira pendência na administração. */

export type LinhaClassificada = {
  codigo: string;
  conta: string;
  bloco: Bloco;
  agrupamento: string;
  centroCusto: string;
  valor: number;
  origens: LinhaDemonstrativo[]; // as contas da contabilidade que vieram para cá
};

export type TotaisPorBloco = { custeio: number; investimento: number; financiamento: number; passagem: number };

export type Classificacao = {
  linhas: LinhaClassificada[];
  blocos: TotaisPorBloco;
  porCentroCusto: { centroCusto: string; valor: number }[];
  pendencias: string[]; // contas da contabilidade sem destino no de-para
};

const centavos = (v: number) => Math.round(v * 100);

const indicePlano = (contas: ContaPlano[]) => new Map(contas.map((c) => [c.codigo, c]));
const indiceDePara = (linhas: LinhaDePara[]) => new Map(linhas.map((l) => [l.contaOrigem.trim(), l]));

const BLOCO_ZERADO: TotaisPorBloco = { custeio: 0, investimento: 0, financiamento: 0, passagem: 0 };

/** Soma os itens de despesa por conta de destino. Mantém a conta de origem de cada valor, para rastreabilidade. */
export function classificar(
  dados: DadosDemonstrativo,
  dePara: LinhaDePara[] = DE_PARA,
  plano: ContaPlano[] = PLANO_CONTAS,
): Classificacao {
  const contas = indicePlano(plano);
  const mapa = indiceDePara(dePara);
  const aClassificar = contas.get(CONTA_A_CLASSIFICAR);
  if (!aClassificar) throw new Error(`O plano de contas precisa da conta ${CONTA_A_CLASSIFICAR}`);

  const acumulado = new Map<string, LinhaClassificada>();
  const pendencias = new Set<string>();
  const porCentro = new Map<string, number>();

  for (const grupo of dados.despesas) {
    for (const item of grupo.itens) {
      const nome = item.nome.trim();
      // Alguns rótulos se repetem em grupos diferentes ("Quadras e campo" é manutenção num grupo
      // e benfeitoria no outro): o grupo desempata, e sem entrada qualificada vale o nome sozinho.
      const destino = mapa.get(`${grupo.nome.trim()}|${nome}`) ?? mapa.get(nome);
      const conta = destino ? contas.get(destino.codigoDestino) : undefined;
      if (!destino || !conta) pendencias.add(nome);
      const alvo = conta ?? aClassificar;
      const centroCusto = destino?.centroCustoPadrao ?? 'CC99';

      const atual = acumulado.get(alvo.codigo);
      if (atual) {
        atual.valor = (centavos(atual.valor) + centavos(item.valor)) / 100;
        atual.origens.push({ nome, valor: item.valor });
      } else {
        acumulado.set(alvo.codigo, {
          codigo: alvo.codigo,
          conta: alvo.nome,
          bloco: alvo.bloco,
          agrupamento: alvo.agrupamento,
          centroCusto,
          valor: item.valor,
          origens: [{ nome, valor: item.valor }],
        });
      }
      porCentro.set(centroCusto, (porCentro.get(centroCusto) ?? 0) + centavos(item.valor));
    }
  }

  const linhas = [...acumulado.values()].sort((a, b) => a.codigo.localeCompare(b.codigo));
  const blocos = { ...BLOCO_ZERADO };
  for (const l of linhas) {
    if (l.bloco === 'custeio' || l.bloco === 'investimento' || l.bloco === 'financiamento' || l.bloco === 'passagem') {
      blocos[l.bloco] = (centavos(blocos[l.bloco]) + centavos(l.valor)) / 100;
    }
  }

  const total = dados.despesas.flatMap((g) => g.itens).reduce((t, i) => t + centavos(i.valor), 0);
  const classificado = linhas.reduce((t, l) => t + centavos(l.valor), 0);
  if (total !== classificado) throw new Error('A classificação não fecha com o demonstrativo original');

  return {
    linhas,
    blocos,
    porCentroCusto: [...porCentro.entries()].map(([centroCusto, v]) => ({ centroCusto, valor: v / 100 })).sort((a, b) => b.valor - a.valor),
    pendencias: [...pendencias].sort(),
  };
}
