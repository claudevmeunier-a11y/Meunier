import { ErroValidacao } from '../nucleo/erros';
import { validarDemonstrativo, type ContaDemonstrativo, type DadosDemonstrativo, type GrupoDespesa, type LinhaDemonstrativo } from './modelo';
import { AGRUPADO_PESSOAL, CONTAS, GRUPOS, ITENS, ITENS_AGRUPADOS, RECEITAS } from './nomes';

const VALOR = /^-?\d{1,3}(\.\d{3})*,\d{2}$/;
const ehValor = (c: string) => VALOR.test(c);
const numero = (c: string) => Number(c.replace(/\./g, '').replace(',', '.'));
/** Nome desconhecido: mostra como veio, só com a primeira letra maiúscula. */
const apresentar = (nome: string, de: Record<string, string>) => de[nome] ?? (nome.charAt(0).toUpperCase() + nome.slice(1).toLowerCase());

/** Soma os itens repetidos (o mesmo nome pode vir de contas diferentes) e descarta os zerados. */
function juntar(itens: LinhaDemonstrativo[]): LinhaDemonstrativo[] {
  const soma = new Map<string, number>();
  for (const i of itens) soma.set(i.nome, Math.round(((soma.get(i.nome) ?? 0) + i.valor) * 100) / 100);
  return [...soma].filter(([, valor]) => valor !== 0).map(([nome, valor]) => ({ nome, valor }));
}

export type DemonstrativoImportado = { competencia: string; dados: DadosDemonstrativo };

/**
 * Lê o demonstrativo mensal da administradora (o mesmo que acompanha o boleto) e devolve
 * só os totais que o morador vê. Lançamento a lançamento, nomes e fornecedores ficam de fora.
 */
export function interpretarDemonstrativo(linhas: string[][]): DemonstrativoImportado {
  const periodo = linhas.flat().join(' ').match(/(\d{2})\/(\d{2})\/(\d{4})\s+a\s+\d{2}\/\d{2}\/\d{4}/);
  if (!periodo) throw new ErroValidacao('Não encontrei o período no PDF. Envie o demonstrativo mensal da administradora.');
  if (periodo[1] !== '01') throw new ErroValidacao('O período do PDF não começa no primeiro dia do mês.');
  const competencia = `${periodo[3]}-${periodo[2]}`;

  const contas: ContaDemonstrativo[] = [];
  const receitas: LinhaDemonstrativo[] = [];
  const despesas: GrupoDespesa[] = [];
  let onde: 'inicio' | 'contas' | 'receitas' | 'despesas' | 'fim' = 'inicio';
  let grupo: GrupoDespesa | null = null;

  for (const linha of linhas) {
    const [primeira, ...resto] = linha as [string, ...string[]];
    const titulo = primeira.replace(/:$/, '');
    if (/^Resumo Financeiro/i.test(titulo)) { onde = 'contas'; continue; }
    if (/^Receitas$/i.test(titulo) && onde !== 'despesas') { onde = 'receitas'; continue; }
    if (/^Despesas$/i.test(titulo) && onde === 'receitas') { onde = 'despesas'; grupo = null; continue; }
    if (/^Resumo$/i.test(titulo) && onde === 'despesas') { onde = 'fim'; continue; }
    if (/^(Página|Período|Condomínio|Demonstrativo|Total)/i.test(titulo)) continue;

    if (onde === 'contas') {
      if (/^TOTAL$/i.test(titulo)) { onde = 'inicio'; continue; }
      if (resto.length === 4 && resto.every(ehValor)) {
        const [anterior, creditos, debitos, atual] = resto.map(numero) as [number, number, number, number];
        contas.push({ nome: CONTAS[contas.length] ?? titulo, anterior, creditos, debitos, atual });
      }
      continue;
    }
    if (onde === 'receitas' && resto.length === 1 && ehValor(resto[0]!)) {
      receitas.push({ nome: apresentar(titulo, RECEITAS), valor: numero(resto[0]!) });
      continue;
    }
    if (onde === 'despesas') {
      if (resto.length === 1 && ehValor(resto[0]!)) {
        // Linha de item. Impostos das aplicações vêm soltos no fim, fora de um grupo.
        const imposto = /^I(RRF|OF) s\/Aplic/i.test(titulo);
        const nome = imposto ? (titulo.toUpperCase().startsWith('IRRF') ? 'Imposto de renda' : 'IOF') : apresentar(titulo, ITENS);
        const destino = imposto ? GRUPOS.APLIC! : grupo?.nome;
        if (!destino) continue;
        let alvo = despesas.find((g) => g.nome === destino);
        if (!alvo) { alvo = { nome: destino, itens: [] }; despesas.push(alvo); }
        alvo.itens.push({ nome: ITENS_AGRUPADOS.includes(titulo) ? AGRUPADO_PESSOAL : nome, valor: numero(resto[0]!) });
        continue;
      }
      // Linha só com o nome: começa um grupo. Linha só com número: é o subtotal do grupo, já somado.
      if (resto.length === 0 && !ehValor(titulo) && !/^BANCARIAS$/i.test(titulo)) {
        const nome = apresentar(titulo, GRUPOS);
        grupo = despesas.find((g) => g.nome === nome) ?? { nome, itens: [] };
        if (!despesas.includes(grupo)) despesas.push(grupo);
      }
    }
  }

  if (!contas.length || !receitas.length || !despesas.length) throw new ErroValidacao('O PDF não tem o Demonstrativo Geral de Receitas e Despesas completo.');
  const dados = validarDemonstrativo({
    contas,
    receitas: juntar(receitas),
    despesas: despesas.map((g) => ({ nome: g.nome, itens: juntar(g.itens) })).filter((g) => g.itens.length),
  });
  return { competencia, dados };
}
