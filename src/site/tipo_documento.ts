// Sem 'use client': estas funções são chamadas por páginas do servidor.

/** Nome do arquivo ou tipo indica PDF (o visualizador só abre PDF; imagens continuam pelo link). */
export function ehPdf(nomeOuTipo: string | null | undefined): boolean {
  return Boolean(nomeOuTipo && /(\.pdf$|application\/pdf)/i.test(nomeOuTipo));
}
