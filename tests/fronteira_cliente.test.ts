import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ehPdf } from '../src/site/tipo_documento';

const arquivos = ['app', 'src'].flatMap((d) => readdirSync(d, { recursive: true, encoding: 'utf8' }).map((f) => join(d, f))).filter((f) => /\.tsx?$/.test(f));
const ehCliente = (f: string) => /^\s*['"]use client['"]/.test(readFileSync(f, 'utf8'));

function resolver(origem: string, caminho: string): string | undefined {
  const base = caminho.startsWith('@/') ? caminho.slice(2) : join(dirname(origem), caminho);
  return [`${base}.tsx`, `${base}.ts`, join(base, 'index.tsx'), join(base, 'index.ts')].find((f) => existsSync(f));
}

describe('fronteira entre servidor e navegador', () => {
  it('páginas do servidor só importam componentes e tipos de módulos "use client"', () => {
    const problemas: string[] = [];
    for (const f of arquivos.filter((x) => !ehCliente(x))) {
      for (const m of readFileSync(f, 'utf8').matchAll(/import\s*\{([^}]*)\}\s*from\s*['"]((?:@\/|\.)[^'"]+)['"]/g)) {
        const alvo = resolver(f, m[2]!);
        if (!alvo || !ehCliente(alvo)) continue;
        const funcoes = m[1]!.split(',').map((n) => n.trim()).filter((n) => /^[a-z]/.test(n) && !n.startsWith('type '));
        if (funcoes.length) problemas.push(`${f}: ${funcoes.join(', ')} de ${alvo}`);
      }
    }
    expect(problemas).toEqual([]);
  });

  it('reconhece PDF pelo nome ou pelo tipo', () => {
    expect(ehPdf('documento.PDF')).toBe(true);
    expect(ehPdf('application/pdf')).toBe(true);
    expect(ehPdf('foto.jpg')).toBe(false);
    expect(ehPdf(null)).toBe(false);
  });
});
