import { ErroValidacao } from '../nucleo/erros';

/** Demonstrativo mensal consolidado, na mesma ordem do verso do boleto: contas, receitas, despesas por grupo e resumo. */
export type ContaDemonstrativo = { nome: string; anterior: number; creditos: number; debitos: number; atual: number };
export type LinhaDemonstrativo = { nome: string; valor: number };
export type GrupoDespesa = { nome: string; itens: LinhaDemonstrativo[] };
export type DadosDemonstrativo = { contas: ContaDemonstrativo[]; receitas: LinhaDemonstrativo[]; despesas: GrupoDespesa[] };
export type Demonstrativo = DadosDemonstrativo & { competencia: string }; // AAAA-MM
export type ResumoDemonstrativo = { anterior: number; receitas: number; despesas: number; resultado: number; atual: number };

export const COMPETENCIA = /^\d{4}-(0[1-9]|1[0-2])$/;
const centavos = (v: number) => Math.round(v * 100);
const soma = (vs: number[]) => vs.reduce((t, v) => t + centavos(v), 0);

export const totalGrupo = (g: GrupoDespesa): number => soma(g.itens.map((i) => i.valor)) / 100;

export function resumir(d: DadosDemonstrativo): ResumoDemonstrativo {
  const receitas = soma(d.receitas.map((r) => r.valor));
  const despesas = soma(d.despesas.flatMap((g) => g.itens.map((i) => i.valor)));
  return {
    anterior: soma(d.contas.map((c) => c.anterior)) / 100,
    receitas: receitas / 100,
    despesas: despesas / 100,
    resultado: (receitas - despesas) / 100,
    atual: soma(d.contas.map((c) => c.atual)) / 100,
  };
}

const nomeValido = (v: unknown): v is string => typeof v === 'string' && v.trim().length > 0 && v.length <= 120;
const valorValido = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const lista = (v: unknown): v is Record<string, unknown>[] => Array.isArray(v) && v.length > 0 && v.every((x) => x !== null && typeof x === 'object');

/** Recusa demonstrativo incompleto ou que não fecha: o morador nunca vê um mês com soma errada. Descarta campos não previstos. */
export function validarDemonstrativo(entrada: unknown): DadosDemonstrativo {
  const e = (entrada ?? {}) as Record<string, unknown>;
  if (!lista(e.contas) || !lista(e.receitas) || !lista(e.despesas)) throw new ErroValidacao('Demonstrativo incompleto: informe contas, receitas e despesas');
  const linha = (l: Record<string, unknown>): LinhaDemonstrativo => {
    if (!nomeValido(l.nome) || !valorValido(l.valor)) throw new ErroValidacao('Linha do demonstrativo inválida');
    return { nome: l.nome.trim(), valor: l.valor };
  };
  const contas = e.contas.map((c): ContaDemonstrativo => {
    const { nome, anterior, creditos, debitos, atual } = c;
    if (!nomeValido(nome) || !valorValido(anterior) || !valorValido(creditos) || !valorValido(debitos) || !valorValido(atual)) throw new ErroValidacao('Conta do demonstrativo inválida');
    if (centavos(anterior) + centavos(creditos) - centavos(debitos) !== centavos(atual)) throw new ErroValidacao(`A conta "${nome}" não fecha`);
    return { nome: nome.trim(), anterior, creditos, debitos, atual };
  });
  const despesas = e.despesas.map((g): GrupoDespesa => {
    if (!nomeValido(g.nome) || !lista(g.itens)) throw new ErroValidacao('Grupo de despesas inválido');
    return { nome: g.nome.trim(), itens: g.itens.map(linha) };
  });
  const dados = { contas, receitas: e.receitas.map(linha), despesas };
  const r = resumir(dados);
  if (centavos(r.anterior) + centavos(r.resultado) !== centavos(r.atual)) throw new ErroValidacao('O demonstrativo não fecha: saldo anterior + receitas − despesas é diferente do saldo final');
  return dados;
}
