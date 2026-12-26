import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  ancora, curva, ligacoesDaConstelacao, nosDaConstelacao, LIGACOES_VIVAS, LIGACOES_PREVISTAS, CENTRO, QUADRO,
} from '../src/painel/constelacao.js';
import { estruturaDoMapa } from '../src/painel/mapa_gestao.js';

describe('constelação dos setores', () => {
  const nos = nosDaConstelacao();

  it('traz todos os setores do mapa, sem inventar nem esquecer nenhum', () => {
    const doMapa = estruturaDoMapa().map((m) => m.id).sort();
    expect(nos.map((n) => n.id).sort()).toEqual(doMapa);
  });

  /** O estado não é escrito aqui: se fosse, esta tela e o painel poderiam discordar. */
  it('o estado de cada setor vem da mesma fonte do painel', () => {
    const doMapa = Object.fromEntries(estruturaDoMapa().map((m) => [m.id, m.estado]));
    for (const n of nos) expect(n.estado, n.nome).toBe(doMapa[n.id]);
    const fonte = readFileSync('src/painel/constelacao.ts', 'utf8');
    expect(fonte).toContain('estruturaDoMapa');
  });

  it('setor em operação é link; setor previsto não leva a lugar nenhum (regra 11)', () => {
    for (const n of nos) {
      if (n.estado === 'ativo') expect(n.href, n.nome).toBeTruthy();
      else expect(n.href, n.nome).toBeNull();
    }
    const c = readFileSync('src/site/constelacao.tsx', 'utf8');
    expect(c).toContain('no.href');
    expect(c).toContain('cst-no-parado');
  });

  it('nenhum ponto cai fora do quadro', () => {
    const margem = 90; // sobra para o rótulo ao lado do ponto
    for (const n of nos) {
      expect(n.x, `${n.nome} à esquerda`).toBeGreaterThan(margem);
      expect(n.x, `${n.nome} à direita`).toBeLessThan(QUADRO.largura - margem);
      expect(n.y, `${n.nome} acima`).toBeGreaterThan(40);
      expect(n.y, `${n.nome} abaixo`).toBeLessThan(QUADRO.altura - 40);
    }
  });

  it('nenhum ponto cai em cima de outro, nem em cima do centro', () => {
    for (let i = 0; i < nos.length; i++) {
      const a = nos[i]!;
      expect(Math.hypot(a.x - CENTRO.x, a.y - CENTRO.y), `${a.nome} no centro`).toBeGreaterThan(90);
      for (let j = i + 1; j < nos.length; j++) {
        const b = nos[j]!;
        expect(Math.hypot(a.x - b.x, a.y - b.y), `${a.nome} e ${b.nome}`).toBeGreaterThan(70);
      }
    }
  });

  it('toda ligação aponta para setores que existem', () => {
    const ids = new Set(nos.map((n) => n.id));
    for (const l of ligacoesDaConstelacao()) {
      expect(ids.has(l.de), l.de).toBe(true);
      expect(ids.has(l.para), l.para).toBe(true);
      expect(l.de).not.toBe(l.para);
      expect(l.porque.length, `${l.de}-${l.para} precisa de motivo`).toBeGreaterThan(10);
    }
  });

  /**
   * O coração da honestidade desta tela: uma ligação só é desenhada como viva se os dois setores
   * estiverem em operação. Uma linha acesa até um módulo que não existe diria que ele funciona.
   */
  it('ligação viva só entre setores que estão os dois em operação', () => {
    const estado = Object.fromEntries(nos.map((n) => [n.id, n.estado]));
    for (const l of LIGACOES_VIVAS) {
      expect(estado[l.de], `${l.de} precisa estar em operação`).toBe('ativo');
      expect(estado[l.para], `${l.para} precisa estar em operação`).toBe('ativo');
    }
  });

  it('ligação prevista tem ao menos uma ponta fora de operação', () => {
    const estado = Object.fromEntries(nos.map((n) => [n.id, n.estado]));
    for (const l of LIGACOES_PREVISTAS) {
      const vivos = [l.de, l.para].filter((i) => estado[i] === 'ativo').length;
      expect(vivos, `${l.de}-${l.para} já funciona: deveria estar entre as vivas`).toBeLessThan(2);
    }
  });

  it('não há ligação repetida, nem nos dois sentidos', () => {
    const vistas = new Set<string>();
    for (const l of ligacoesDaConstelacao()) {
      const chave = [l.de, l.para].sort().join('|');
      expect(vistas.has(chave), chave).toBe(false);
      vistas.add(chave);
    }
  });

  it('o rótulo se afasta do ponto para o lado certo', () => {
    expect(ancora(CENTRO.x + 200)).toBe('start');
    expect(ancora(CENTRO.x - 200)).toBe('end');
    expect(ancora(CENTRO.x)).toBe('middle');
  });

  it('a curva começa e termina onde foi pedido', () => {
    expect(curva(10, 20, 110, 220)).toMatch(/^M10\.0,20\.0 Q.* 110\.0,220\.0$/);
  });

  it('apontar um setor acende as linhas dele, sem JavaScript', () => {
    const css = readFileSync('app/globals.css', 'utf8');
    for (const n of nos) expect(css, n.id).toContain(`.cst-no-${n.id}:hover) .cst-de-${n.id}`);
    // Acender uma ligação prevista em dourado faria dela uma conversa que já acontece.
    for (const n of nos) {
      expect(css, `${n.id} previsto`).toContain(`.cst-no-${n.id}:hover) .cst-elo.cst-de-${n.id}`);
      expect(css, `${n.id} vivo`).toContain(`.cst-no-${n.id}:hover) .cst-elo-vivo.cst-de-${n.id}`);
    }
    // Funciona pelo teclado também, não só pelo mouse.
    expect(css).toContain(':focus-visible) .cst-de-food_truck');
    const c = readFileSync('src/site/constelacao.tsx', 'utf8');
    expect(c).not.toContain('use client');
  });

  it('o alvo de toque é maior que o ponto desenhado', () => {
    const c = readFileSync('src/site/constelacao.tsx', 'utf8');
    expect(c).toContain('cst-alvo');
    expect(c).toContain('r={30}');
  });

  /** O nome do setor é o alvo maior e mais óbvio: tirá-lo do clique deixa a tela difícil de usar. */
  it('o nome do setor também clica, não só o ponto', () => {
    const css = readFileSync('app/globals.css', 'utf8');
    const bloco = css.slice(css.indexOf('---- Constelação dos setores ----'));
    expect(bloco).not.toContain('pointer-events: none');
  });

  it('é a tela principal da Diretoria, e o login cai nela', () => {
    const p = readFileSync('app/diretoria/mapa/page.tsx', 'utf8');
    expect(p).toContain('<Constelacao />');
    expect(p).toContain("permissoes.has('gestao.mapa')");
    const a = readFileSync('src/site/area_inicial.ts', 'utf8');
    expect(a).toContain("return '/diretoria/mapa'");
    // O administrador continua indo para o painel, que é a tela de trabalho dele.
    expect(a.indexOf("'/admin/painel'")).toBeLessThan(a.indexOf("return '/diretoria/mapa'"));
  });

  it('a tela diz o estado por escrito, não só pela cor', () => {
    const c = readFileSync('src/site/constelacao.tsx', 'utf8');
    expect(c).toContain('Em operação');
    expect(c).toContain('Previsto');
    expect(c).toContain('aria-label');
  });
});
