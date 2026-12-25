import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * A associação chama de "receita extraordinária" o que entra sem ser taxa nem
 * verba de investimento. "Receita acessória" é o nome do plano padrão da
 * administradora, e ver os dois na mesma plataforma faz o leitor procurar uma
 * diferença que não existe. Este teste impede o nome antigo de voltar por uma
 * tela nova ou por um plano de contas copiado de outro lugar.
 */

function arquivosDe(raiz: string): string[] {
  return readdirSync(raiz).flatMap((nome) => {
    const caminho = join(raiz, nome);
    if (statSync(caminho).isDirectory()) return nome === 'node_modules' ? [] : arquivosDe(caminho);
    return /\.(ts|tsx)$/.test(nome) ? [caminho] : [];
  });
}

describe('nomenclatura das receitas', () => {
  it('nenhuma tela ou plano de contas usa "receita acessória"', () => {
    const encontrados = ['src', 'app']
      .flatMap(arquivosDe)
      .filter((f) => !f.endsWith('nomenclatura_receitas.test.ts'))
      .filter((f) => /receitas?\s+acess[óo]ri/i.test(readFileSync(f, 'utf8')));
    expect(encontrados).toEqual([]);
  });

  it('a conta de cobrança do plano contábil tem o nome novo', () => {
    const plano = readFileSync('src/contabilidade/plano-contabil.ts', 'utf8');
    expect(plano).toContain('Receitas extraordinárias de cobrança');
  });
});
