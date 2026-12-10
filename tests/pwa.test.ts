import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const raiz = join(__dirname, '..');
const sw = readFileSync(join(raiz, 'public/sw.js'), 'utf8');

describe('PWA: privacidade do service worker', () => {
  it('não guarda em cache as áreas autenticadas nem a API', () => {
    for (const caminho of ['/admin', '/portal', '/entrar', '/api']) {
      expect(sw).toContain(`'${caminho}'`);
    }
  });

  it('não pré-carrega páginas dinâmicas nem dados de moradores', () => {
    const bloco = sw.slice(sw.indexOf('const ESTATICOS'), sw.indexOf('];', sw.indexOf('const ESTATICOS')));
    expect(bloco).not.toMatch(/admin|portal|entrar|api/);
  });

  it('responde pedidos de outras origens sem interferir', () => {
    expect(sw).toContain("url.origin !== self.location.origin");
  });
});

describe('PWA: manifesto e ícones', () => {
  it('manifesto tem nome, cores e ícones 192 e 512', async () => {
    const { default: manifest } = await import('../app/manifest.js');
    const m = manifest();
    expect(m.name).toContain('Golden Park');
    expect(m.display).toBe('standalone');
    expect(m.icons?.map((i) => i.sizes)).toEqual(['192x192', '512x512']);
  });

  it('arquivos de ícone existem', () => {
    expect(readFileSync(join(raiz, 'public/marca/icone-192.png')).length).toBeGreaterThan(0);
    expect(readFileSync(join(raiz, 'public/marca/icone-512.png')).length).toBeGreaterThan(0);
  });
});
