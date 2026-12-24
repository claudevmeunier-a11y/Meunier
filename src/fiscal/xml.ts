/**
 * Leitura do XML da NF-e.
 *
 * Quando o fornecedor manda o XML, ele é a fonte certa: os campos vêm
 * nomeados e não dependem de como o PDF foi diagramado. Sempre que houver
 * XML e PDF na mesma mensagem, é o XML que vale.
 */

import type { DocumentoLido } from './leitura';

/** Conteúdo da primeira ocorrência de uma tag. Sem biblioteca: o XML da NF-e é previsível. */
export function tag(xml: string, nome: string): string {
  const m = xml.match(new RegExp(`<${nome}(?:\\s[^>]*)?>([^<]*)</${nome}>`));
  return m ? m[1].trim() : '';
}

/** Conteúdo de um bloco inteiro, com as tags de dentro. */
export function bloco(xml: string, nome: string): string {
  const m = xml.match(new RegExp(`<${nome}(?:\\s[^>]*)?>([\\s\\S]*?)</${nome}>`));
  return m ? m[1] : '';
}

/** Reconhece um XML de NF-e pela estrutura, não pela extensão do arquivo. */
export function ehNfe(conteudo: string): boolean {
  return /<infNFe[\s>]/.test(conteudo) && /<emit[\s>]/.test(conteudo);
}

/** Data de uma tag dhEmi (2026-12-22T14:46:05-03:00) ou dEmi (2026-12-22). */
export function dataDoXml(valor: string): string | null {
  const m = valor.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[1]}-${m[2]}-${m[3]}` : null;
}

/** Lê a NF-e inteira a partir do XML. */
export function lerNfe(xml: string, nomeArquivo: string): DocumentoLido {
  const emit = bloco(xml, 'emit');
  const ide = bloco(xml, 'ide');
  const totais = bloco(xml, 'ICMSTot');
  const cobranca = bloco(xml, 'cobr');

  const chave = (xml.match(/Id="NFe(\d{44})"/) ?? [])[1] ?? '';
  const emissao = dataDoXml(tag(ide, 'dhEmi') || tag(ide, 'dEmi'));
  const valorBruto = tag(totais, 'vNF');
  const valor = valorBruto ? Number(valorBruto) : null;
  // A primeira duplicata é a parcela mais próxima; sem cobrança, a nota é à vista.
  const vencimento = dataDoXml(tag(bloco(cobranca, 'dup'), 'dVenc'));

  // Nota de serviço tem modelo 55 só em NF-e de produto; o 65 é cupom.
  const modelo = tag(ide, 'mod');
  const faltando: string[] = [];
  if (!emissao) faltando.push('emissão');
  if (valor === null || !Number.isFinite(valor)) faltando.push('valor');

  return {
    tipo: 'nfe',
    emitenteNome: tag(emit, 'xNome'),
    emitenteCnpj: tag(emit, 'CNPJ').replace(/\D+/g, ''),
    numero: tag(ide, 'nNF'),
    serie: tag(ide, 'serie'),
    chaveAcesso: chave,
    emissao,
    vencimento,
    valor: valor !== null && Number.isFinite(valor) ? valor : null,
    pendencia: [
      ...faltando.map((f) => f),
      ...(modelo && modelo !== '55' ? [`modelo ${modelo}`] : []),
    ].length
      ? `conferir: ${[...faltando, ...(modelo && modelo !== '55' ? [`modelo ${modelo}`] : [])].join(', ')}`
      : '',
  };
}
