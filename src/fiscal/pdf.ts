import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

/**
 * Texto de um PDF preservando as colunas.
 *
 * A leitura dos documentos fiscais depende de onde cada número está na página:
 * num DANFE o rótulo fica acima do valor, e o que diz qual valor pertence a
 * qual rótulo é o alinhamento. Extrair só as palavras perderia isso, então
 * cada linha é remontada numa grade de caracteres, pela coordenada de cada
 * pedaço de texto — o mesmo que um "pdftotext -layout" produz.
 */

/** Largura média de um caractere, em pontos. Define a escala da grade. */
const PONTOS_POR_CARACTERE = 5.2;
/** Dois pedaços a menos disto de distância vertical estão na mesma linha. */
const TOLERANCIA_LINHA = 2;

type Pedaco = { x: number; y: number; texto: string };

/** Põe cada pedaço na sua coluna, preenchendo com espaços o que vem antes. */
export function montarLinha(pedacos: Pedaco[]): string {
  let linha = '';
  for (const p of [...pedacos].sort((a, b) => a.x - b.x)) {
    const coluna = Math.round(p.x / PONTOS_POR_CARACTERE);
    if (coluna > linha.length) linha = linha.padEnd(coluna, ' ');
    // Quando dois pedaços se sobrepõem, o segundo entra logo depois do primeiro,
    // com um espaço, em vez de apagar o que já estava ali.
    linha += (linha.length > coluna && linha.length > 0 ? ' ' : '') + p.texto;
  }
  return linha.replace(/\s+$/, '');
}

/** Agrupa os pedaços por altura e devolve as linhas, de cima para baixo. */
export function montarPagina(pedacos: Pedaco[]): string[] {
  const alturas = [...new Set(pedacos.map((p) => p.y))].sort((a, b) => b - a);
  const grupos: { y: number; itens: Pedaco[] }[] = [];
  for (const y of alturas) {
    const perto = grupos.find((g) => Math.abs(g.y - y) <= TOLERANCIA_LINHA);
    const itens = pedacos.filter((p) => p.y === y);
    if (perto) perto.itens.push(...itens);
    else grupos.push({ y, itens });
  }
  return grupos.map((g) => montarLinha(g.itens));
}

/** Texto de todas as páginas, com as colunas preservadas. */
export async function textoComLayout(dados: Buffer): Promise<string> {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  // No servidor não há Web Worker: o worker é o arquivo copiado em public/.
  pdfjs.GlobalWorkerOptions.workerSrc = pathToFileURL(
    join(process.cwd(), 'public', 'pdfjs', 'pdf.worker.min.mjs'),
  ).href;
  const documento = await pdfjs.getDocument({
    data: new Uint8Array(dados),
    useSystemFonts: false,
  }).promise;
  const paginas: string[] = [];
  try {
    for (let n = 1; n <= documento.numPages; n += 1) {
      const pagina = await documento.getPage(n);
      const conteudo = await pagina.getTextContent();
      const pedacos: Pedaco[] = [];
      for (const item of conteudo.items) {
        if (!('str' in item) || item.str === '') continue;
        pedacos.push({
          x: item.transform[4] as number,
          y: Math.round(item.transform[5] as number),
          texto: item.str,
        });
      }
      paginas.push(montarPagina(pedacos).join('\n'));
    }
  } finally {
    await Promise.resolve(documento.cleanup?.()).catch(() => undefined);
  }
  return paginas.join('\n');
}
