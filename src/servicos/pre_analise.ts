/**
 * Pré-análise automática do documento anexado (posse ou aluguel). É apoio: nunca aceita nem reprova sozinha.
 * A decisão final continua com a administradora. O serviço de IA entra por injeção (sem chave no repositório).
 */

export type Recomendacao = 'aceitar' | 'reprovar' | 'revisar';

/** Critérios que a pré-análise verifica no documento anexado. Qualquer falha vai para análise humana. */
export const CRITERIOS_DOCUMENTO = [
  'assinado em todos os campos que exigem assinatura',
  'todas as páginas listadas e identificadas',
  'reconhecimento de firma em cartório presente',
] as const;

export interface ResultadoPreAnalise {
  recomendacao: Recomendacao;
  motivos: string[];
}

export interface ArquivoPreAnalise {
  tipo: 'documento_posse' | 'contrato_aluguel' | 'contrato_compra_venda';
  dados: Buffer;
}

export type Analisador = (arquivo: ArquivoPreAnalise) => Promise<ResultadoPreAnalise>;

const RECOMENDACOES: readonly Recomendacao[] = ['aceitar', 'reprovar', 'revisar'];

/** Resultado seguro: quando não há análise confiável, o documento vai para a análise humana. */
function revisarComMotivo(motivo: string): ResultadoPreAnalise {
  return { recomendacao: 'revisar', motivos: [motivo] };
}

export async function preAnalisarDocumento(analisador: Analisador, arquivo: ArquivoPreAnalise): Promise<ResultadoPreAnalise> {
  let bruto: ResultadoPreAnalise;
  try {
    bruto = await analisador(arquivo);
  } catch {
    return revisarComMotivo('Pré-análise indisponível: documento segue para análise humana');
  }
  if (!bruto || !RECOMENDACOES.includes(bruto.recomendacao)) {
    return revisarComMotivo('Resposta da pré-análise inválida: documento segue para análise humana');
  }
  const motivos = Array.isArray(bruto.motivos) ? bruto.motivos.map(String).slice(0, 10) : [];
  return { recomendacao: bruto.recomendacao, motivos };
}
