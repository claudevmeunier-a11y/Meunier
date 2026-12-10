/**
 * Gerador mínimo de PDF de uma página, em texto (Helvetica). Não depende de biblioteca externa.
 * Os caracteres são gravados em Latin-1 (acentos do português).
 */
export function gerarPdfTexto(linhas: string[]): Buffer {
  const escapar = (t: string) => t.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
  const fluxo: string[] = ['BT', '/F1 11 Tf', '14 TL', '50 780 Td'];
  for (const linha of linhas) fluxo.push(`(${escapar(linha.slice(0, 110))}) Tj T*`);
  fluxo.push('ET');
  const conteudo = Buffer.from(fluxo.join('\n'), 'latin1');

  const objetos: Buffer[] = [
    Buffer.from('<< /Type /Catalog /Pages 2 0 R >>', 'latin1'),
    Buffer.from('<< /Type /Pages /Kids [3 0 R] /Count 1 >>', 'latin1'),
    Buffer.from('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>', 'latin1'),
    Buffer.concat([Buffer.from(`<< /Length ${conteudo.length} >>\nstream\n`, 'latin1'), conteudo, Buffer.from('\nendstream', 'latin1')]),
    Buffer.from('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>', 'latin1'),
  ];

  const partes: Buffer[] = [Buffer.from('%PDF-1.4\n', 'latin1')];
  const posicoes: number[] = [];
  let tamanho = partes[0].length;
  objetos.forEach((obj, i) => {
    posicoes.push(tamanho);
    const bloco = Buffer.concat([Buffer.from(`${i + 1} 0 obj\n`, 'latin1'), obj, Buffer.from('\nendobj\n', 'latin1')]);
    partes.push(bloco);
    tamanho += bloco.length;
  });
  const xref = ['xref', `0 ${objetos.length + 1}`, '0000000000 65535 f '];
  for (const p of posicoes) xref.push(`${String(p).padStart(10, '0')} 00000 n `);
  partes.push(Buffer.from(`${xref.join('\n')}\ntrailer\n<< /Size ${objetos.length + 1} /Root 1 0 R >>\nstartxref\n${tamanho}\n%%EOF\n`, 'latin1'));
  return Buffer.concat(partes);
}
