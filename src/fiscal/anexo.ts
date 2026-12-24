/**
 * Decide como ler cada anexo e completa o que faltar.
 *
 * Ordem de confiança: o XML da NF-e vem primeiro, porque traz os campos
 * nomeados; depois a linha digitável do boleto, que carrega valor e
 * vencimento codificados; por último a leitura do texto do PDF.
 */

import { acharLinhaDigitavel, conferirCampos, valorDaLinha, vencimentoDaLinha } from './boleto';
import { competenciaDe, lerCompetenciaDeclarada, lerDocumento, type DocumentoLido } from './leitura';
import { ehNfe, lerNfe } from './xml';

export type Anexo = {
  nome: string;
  /** Texto do PDF já extraído, ou o próprio conteúdo quando for XML. */
  texto: string;
  /** Data em que o documento chegou, para desempatar o fator do boleto. */
  recebidoEm: string;
};

export type DocumentoCompleto = DocumentoLido & { competencia: string | null };

/** Lê um anexo pelo caminho mais confiável que ele permitir. */
export function lerAnexo({ nome, texto, recebidoEm }: Anexo): DocumentoCompleto {
  if (ehNfe(texto)) {
    const d = lerNfe(texto, nome);
    return { ...d, competencia: competenciaDe(d.emissao) };
  }

  const d = lerDocumento(texto, nome);
  const linha = acharLinhaDigitavel(texto);
  if (linha && conferirCampos(linha)) {
    // A linha digitável é mais confiável que o texto do papel para estes dois campos.
    const valor = valorDaLinha(linha);
    const vencimento = vencimentoDaLinha(linha, d.emissao ?? recebidoEm);
    const completo: DocumentoLido = {
      ...d,
      valor: valor ?? d.valor,
      vencimento: vencimento ?? d.vencimento,
    };
    const faltando: string[] = [];
    // O boleto não traz data de emissão; o que ele precisa ter é vencimento e valor.
    if (!completo.emissao && completo.tipo !== 'boleto') faltando.push('emissão');
    if (completo.valor === null) faltando.push('valor');
    if (!completo.vencimento && completo.tipo === 'boleto') faltando.push('vencimento');
    if (!completo.emitenteCnpj) faltando.push('CNPJ do emitente');
    return {
      ...completo,
      pendencia: faltando.length ? `conferir: ${faltando.join(', ')}` : '',
      competencia: competenciaDe(completo.emissao ?? recebidoEm),
    };
  }

  return { ...d, competencia: lerCompetenciaDeclarada(texto) ?? competenciaDe(d.emissao) };
}
