import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { ErroValidacao } from '../nucleo/erros';

/**
 * Texto do PDF em linhas de células: cada linha é o que está na mesma altura da página,
 * separado onde há um espaço largo (as colunas do demonstrativo).
 */
export async function linhasDoPdf(dados: Buffer): Promise<string[][]> {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  // No servidor não há Web Worker: o worker do PDF.js é o arquivo copiado em public/ (script copiar_pdfjs).
  pdfjs.GlobalWorkerOptions.workerSrc = pathToFileURL(join(process.cwd(), 'public', 'pdfjs', 'pdf.worker.min.mjs')).href;
  let documento;
  try {
    documento = await pdfjs.getDocument({ data: new Uint8Array(dados), useSystemFonts: false }).promise;
  } catch (erro) {
    console.error('financeiro: falha ao abrir o PDF', erro);
    throw new ErroValidacao('Não consegui ler este PDF. Envie o arquivo original da administradora.');
  }
  const linhas: string[][] = [];
  try {
    for (let n = 1; n <= documento.numPages; n++) {
      const pagina = await documento.getPage(n);
      const conteudo = await pagina.getTextContent();
      const porAltura = new Map<number, { x: number; texto: string; largura: number }[]>();
      for (const item of conteudo.items) {
        if (!('str' in item)) continue;
        const altura = Math.round(item.transform[5]!);
        const chave = porAltura.has(altura) ? altura : porAltura.has(altura + 1) ? altura + 1 : porAltura.has(altura - 1) ? altura - 1 : altura;
        if (!porAltura.has(chave)) porAltura.set(chave, []);
        porAltura.get(chave)!.push({ x: item.transform[4]!, texto: item.str, largura: item.width ?? 0 });
      }
      for (const altura of [...porAltura.keys()].sort((a, b) => b - a)) {
        const celulas: string[] = [];
        for (const item of porAltura.get(altura)!.sort((a, b) => a.x - b.x)) {
          // Espaço largo (coluna) ou dois espaços seguidos separam células.
          const separa = (item.texto.trim() === '' && item.largura >= 4) || /\s{2}/.test(item.texto);
          const partes = item.texto.split(/\s{2,}/);
          if (separa && item.texto.trim() === '') { celulas.push(''); continue; }
          partes.forEach((parte, i) => {
            if (i > 0 || celulas.length === 0 || celulas[celulas.length - 1] === '') celulas.push(parte);
            else celulas[celulas.length - 1] += parte;
          });
        }
        const limpas = celulas.map((c) => c.replace(/\s+/g, ' ').trim()).filter((c) => c !== '');
        if (limpas.length) linhas.push(limpas);
      }
    }
  } finally {
    await Promise.resolve(documento.cleanup?.()).catch(() => undefined);
  }
  return linhas;
}
