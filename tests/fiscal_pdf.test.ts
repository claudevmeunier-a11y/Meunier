import { describe, expect, it } from 'vitest';
import { montarLinha, montarPagina } from '../src/fiscal/pdf';

/**
 * Remontagem do layout: é o alinhamento que diz qual valor pertence a qual
 * rótulo, então a posição de cada pedaço na linha precisa ser preservada.
 */

describe('montagem de uma linha', () => {
  it('põe cada pedaço na coluna da sua posição', () => {
    const linha = montarLinha([
      { x: 0, y: 100, texto: 'ESQUERDA' },
      { x: 520, y: 100, texto: 'DIREITA' },
    ]);
    expect(linha.startsWith('ESQUERDA')).toBe(true);
    expect(linha.indexOf('DIREITA')).toBe(100);
  });

  it('ordena pela posição, não pela ordem em que vieram', () => {
    const linha = montarLinha([
      { x: 260, y: 10, texto: 'MEIO' },
      { x: 0, y: 10, texto: 'INICIO' },
    ]);
    expect(linha.trim().startsWith('INICIO')).toBe(true);
    expect(linha.indexOf('MEIO')).toBeGreaterThan(linha.indexOf('INICIO'));
  });

  it('não deixa um pedaço apagar o anterior quando se sobrepõem', () => {
    const linha = montarLinha([
      { x: 0, y: 10, texto: 'UM TEXTO LONGO' },
      { x: 5, y: 10, texto: 'OUTRO' },
    ]);
    expect(linha).toContain('UM TEXTO LONGO');
    expect(linha).toContain('OUTRO');
  });
});

describe('montagem da página', () => {
  it('devolve as linhas de cima para baixo', () => {
    const linhas = montarPagina([
      { x: 0, y: 50, texto: 'EMBAIXO' },
      { x: 0, y: 700, texto: 'EM CIMA' },
    ]);
    expect(linhas[0]).toContain('EM CIMA');
    expect(linhas[1]).toContain('EMBAIXO');
  });

  it('junta na mesma linha o que está quase na mesma altura', () => {
    const linhas = montarPagina([
      { x: 0, y: 300, texto: 'ROTULO' },
      { x: 260, y: 299, texto: 'VALOR' },
    ]);
    expect(linhas).toHaveLength(1);
    expect(linhas[0]).toContain('ROTULO');
    expect(linhas[0]).toContain('VALOR');
  });

  it('mantém separadas as linhas de alturas diferentes', () => {
    const linhas = montarPagina([
      { x: 0, y: 300, texto: 'PRIMEIRA' },
      { x: 0, y: 280, texto: 'SEGUNDA' },
    ]);
    expect(linhas).toHaveLength(2);
  });
});
