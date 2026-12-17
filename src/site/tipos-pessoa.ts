import { ErroValidacao } from '../nucleo/erros';

/** Tipos oferecidos nos formulários da ficha. Veículo e pet voltam quando houver a integração por API. */
export type TipoPessoa = 'proprietario' | 'morador_responsavel' | 'inquilino' | 'conjuge' | 'dependente' | 'contato_emergencia';
export const ROTULO_TIPO_PESSOA: Record<TipoPessoa, string> = {
  proprietario: 'Proprietário', morador_responsavel: 'Morador responsável', inquilino: 'Inquilino',
  conjuge: 'Cônjuge', dependente: 'Dependente', contato_emergencia: 'Contato de emergência',
};
/** Administração: o inquilino tem formulário próprio. */
export const TIPOS_ADMIN: TipoPessoa[] = ['proprietario', 'morador_responsavel', 'conjuge', 'dependente', 'contato_emergencia'];
/** Portal: o morador só pede a inclusão destes; os demais são cadastrados pela administração. */
export const TIPOS_PORTAL: TipoPessoa[] = ['conjuge', 'dependente', 'contato_emergencia'];

const CAMPOS = ['nome', 'parentesco', 'telefone', 'cpf', 'cpfConfirmacao', 'nascimento', 'sexo', 'email'];

/** Traduz o tipo escolhido para a categoria e o papel usados nas regras da ficha. */
export function lerPessoaFicha(fd: FormData, permitidos: readonly TipoPessoa[]): { categoria: string; dados: Record<string, string> } {
  const tipo = String(fd.get('tipoPessoa') ?? '') as TipoPessoa;
  if (!permitidos.includes(tipo)) throw new ErroValidacao('Escolha um tipo da lista');
  const dados: Record<string, string> = {};
  for (const c of CAMPOS) dados[c] = String(fd.get(c) ?? '');
  if (tipo === 'proprietario') return { categoria: 'morador', dados: { ...dados, proprietario: 'sim', papel: fd.get('moraNaUnidade') === 'nao' ? 'nao_mora' : 'responsavel' } };
  if (tipo === 'morador_responsavel') return { categoria: 'morador', dados: { ...dados, papel: 'responsavel' } };
  if (tipo === 'inquilino') return { categoria: 'morador', dados: { ...dados, papel: 'inquilino' } };
  return { categoria: tipo, dados };
}

/** Título legível de um item da ficha. */
export function tituloItemFicha(categoria: string, dados: Record<string, string>, rotuloPadrao: string): string {
  if (categoria !== 'morador') return rotuloPadrao;
  if (dados.proprietario === 'sim') return dados.papel === 'nao_mora' ? 'Proprietário (não mora na unidade)' : 'Proprietário e morador responsável';
  return dados.papel === 'inquilino' ? 'Inquilino' : dados.papel === 'dependente' ? 'Dependente' : 'Morador responsável';
}
