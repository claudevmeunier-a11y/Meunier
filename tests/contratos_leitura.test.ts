import { describe, expect, it } from 'vitest';
import { vencimentoDoPdf, vencimentoDoTexto } from '../src/contratos/leitura.js';

/** PDF sintético de uma página com uma linha de texto. */
function pdf(texto: string): Buffer {
  const fluxo = `BT /F1 10 Tf 20 700 Td (${texto}) Tj ET`;
  const objetos = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 600 800] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    `<< /Length ${fluxo.length} >>\nstream\n${fluxo}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ];
  let corpo = '%PDF-1.4\n';
  const posicoes = objetos.map((o, i) => {
    const p = corpo.length;
    corpo += `${i + 1} 0 obj\n${o}\nendobj\n`;
    return p;
  });
  const xref = corpo.length;
  corpo += `xref\n0 6\n0000000000 65535 f \n${posicoes.map((p) => `${String(p).padStart(10, '0')} 00000 n \n`).join('')}`;
  return Buffer.from(`${corpo}trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`, 'latin1');
}

describe('leitura do vencimento do contrato', () => {
  it('lê data de término numérica ou por extenso', () => {
    expect(vencimentoDoTexto('A vigência deste contrato vai até 31/12/2027.', '2027-01-01')).toBe('2027-12-31');
    expect(vencimentoDoTexto('O contrato vigorará até o dia 5 de março de 2028.', '2027-01-01')).toBe('2028-03-05');
  });

  it('calcula pela duração quando não há data de término', () => {
    expect(vencimentoDoTexto('O prazo de vigência é de 12 (doze) meses.', '2027-02-10')).toBe('2028-02-10');
    expect(vencimentoDoTexto('Com prazo de 2 anos.', '2027-02-10')).toBe('2029-02-10');
    expect(vencimentoDoTexto('Prazo de 1 mês.', '2027-01-31')).toBe('2027-03-01');
  });

  it('não arrisca quando há datas diferentes, data inválida ou só data de pagamento', () => {
    expect(vencimentoDoTexto('Vigência até 31/12/2027. Vigência prorrogada até 30/06/2028.', '2027-01-01')).toBeNull();
    expect(vencimentoDoTexto('Vigência até 31/02/2027.', '2027-01-01')).toBeNull();
    expect(vencimentoDoTexto('O pagamento tem vencimento em 10/02/2027.', '2027-01-01')).toBeNull();
  });

  it('lê o texto de um PDF e devolve null para arquivo ilegível', async () => {
    expect(await vencimentoDoPdf(pdf('Vigencia ate 30/09/2028.'), '2027-01-01')).toBe('2028-09-30');
    expect(await vencimentoDoPdf(Buffer.from('%PDF-1.4\nquebrado'), '2027-01-01')).toBeNull();
  });
});
