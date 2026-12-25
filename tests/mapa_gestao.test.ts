import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { quandoEscrito, estadoDoModulo, estruturaDoMapa, ESTADOS_MODULO, ROTULO_ESTADO } from '../src/painel/mapa_gestao.js';
import { DEPARTAMENTOS, MENU_ADMINISTRATIVO_LIBERADO } from '../src/painel/departamentos.js';

describe('mapa de gestão do Golden Park', () => {
  const mapa = estruturaDoMapa();

  it('tem o botão no menu do Administrativo, e o título da tela é igual (regra 20)', () => {
    const menu = readFileSync('src/painel/departamentos.ts', 'utf8');
    const pagina = readFileSync('app/diretoria/mapa/page.tsx', 'utf8');
    expect(menu).toContain("rotulo: 'Mapa de gestão'");
    expect(menu).toContain("href: '/diretoria/mapa'");
    expect(MENU_ADMINISTRATIVO_LIBERADO).toContain('mapa_gestao');
    expect(pagina).toContain('<h1>Mapa de gestão</h1>');
    expect(pagina).toContain("title: 'Mapa de gestão");
  });

  // A numeração do mapa é por importância dentro de uma associação de moradores, e não pela
  // ordem em que os módulos foram construídos.
  it('numera por importância: o dia a dia da associação primeiro, conveniências por último', () => {
    const ordem = mapa.map((m) => m.id);
    expect(ordem[0]).toBe('administrativo');
    expect(ordem[1]).toBe('agenda');
    expect(ordem.indexOf('morador')).toBeLessThan(ordem.indexOf('financeiro'));
    expect(ordem.indexOf('financeiro')).toBeLessThan(ordem.indexOf('obras'));
    expect(ordem.indexOf('food_truck')).toBeGreaterThan(ordem.indexOf('juridico'));
    expect(ordem[ordem.length - 1]).toBe('restaurante');
  });

  it('o mapa é tela da Diretoria, com permissão própria', () => {
    const menu = readFileSync('src/painel/departamentos.ts', 'utf8');
    const pagina = readFileSync('app/diretoria/mapa/page.tsx', 'utf8');
    expect(menu).toContain("permissoes: ['gestao.mapa']");
    expect(pagina).toContain("permissoes.has('gestao.mapa')");
    // E a permissão nasce com a Diretoria, não com o Administrativo.
    const modelos = readFileSync('src/identidade/modelos.ts', 'utf8');
    const diretoria = modelos.slice(modelos.indexOf("codigo: 'diretoria'"), modelos.indexOf("codigo: 'gestor_sistema'"));
    expect(diretoria).toContain("'gestao.mapa'");
  });

  it('todo módulo tem um dos três estados previstos', () => {
    for (const m of mapa) {
      expect(ESTADOS_MODULO).toContain(m.estado);
      expect(ROTULO_ESTADO[m.estado]).toBeTruthy();
    }
  });

  /**
   * O coração da regra 11 nesta tela: o mapa não pode dizer "em operação" para um módulo que o
   * menu não libera. Como o estado é derivado, esta verificação vale para hoje e para quando
   * novos módulos forem liberados.
   */
  it('módulo em operação sempre tem para onde levar', () => {
    for (const m of mapa.filter((x) => x.estado === 'ativo')) {
      expect(m.href, `${m.nome} está em operação e precisa de uma tela para abrir`).toBeTruthy();
    }
  });

  it('um módulo só acende por tela liberada no menu ou por confirmação explícita', () => {
    const liberadas = new Set(MENU_ADMINISTRATIVO_LIBERADO);
    for (const m of mapa.filter((x) => x.estado === 'ativo' && x.id !== 'administrativo')) {
      const item = DEPARTAMENTOS.administracao.navegacao.find((n) => n.href === m.href);
      expect(item, `${m.nome} aponta para uma tela que existe na navegação`).toBeTruthy();
      expect(liberadas.has(item!.id), `${m.nome} aponta para uma tela liberada no menu`).toBe(true);
    }
  });

  it('o Morador ainda não está ativo no mapa', () => {
    const morador = mapa.find((m) => m.id === 'morador')!;
    expect(morador.estado).not.toBe('ativo');
    expect(morador.href).toBeNull();
  });

  it('módulo que não está em operação não vira link para lugar nenhum', () => {
    for (const m of mapa) {
      if (m.estado !== 'ativo') expect(m.href).toBeNull();
    }
  });

  it('módulo sem tela nenhuma aparece como previsto, nunca como pronto', () => {
    expect(estadoDoModulo([], 'juridico')).toBe('planejado');
    expect(estadoDoModulo([], 'manutencao')).toBe('planejado');
    expect(estadoDoModulo([], 'seguranca')).toBe('planejado');
  });

  // Hoje só se trabalha em Administrativo, Agenda e Food Truck. O resto é previsto, mesmo que já
  // exista código: ter tela escrita não é estar em operação nem em construção.
  it('em operação hoje: Administrativo, Agenda e Food Truck; o resto previsto', () => {
    const porId = Object.fromEntries(mapa.map((m) => [m.id, m.estado]));
    expect(porId.agenda).toBe('ativo');
    expect(porId.food_truck).toBe('ativo');
    // O Administrativo aprova as fichas e cuida dos agendamentos e das faltas: sem ele o Food
    // Truck não funcionaria, então ele não pode aparecer como previsto.
    expect(porId.administrativo).toBe('ativo');
    for (const id of ['morador', 'financeiro', 'seguranca', 'manutencao', 'obras', 'juridico', 'patrimonio', 'restaurante']) {
      expect(porId[id], `${id} ainda não está ativo`).toBe('planejado');
    }
  });

  it('tela que existe mas está fora do menu não aparece como em operação', () => {
    expect(MENU_ADMINISTRATIVO_LIBERADO).not.toContain('financeiro');
    expect(estadoDoModulo(['financeiro'], 'financeiro')).toBe('planejado');
  });

  it('uma tela liberada basta para o módulo acender', () => {
    expect(estadoDoModulo(['food_trucks', 'nao_existe'], 'food_truck')).toBe('ativo');
  });

  it('os módulos da arquitetura estão todos no mapa', () => {
    const nomes = mapa.map((m) => m.nome);
    for (const esperado of ['Food Truck', 'Obras', 'Jurídico', 'Manutenção', 'Segurança', 'Restaurante', 'Morador', 'Financeiro']) {
      expect(nomes).toContain(esperado);
    }
  });

  it('nenhum módulo em operação aparece sem resumo, e nenhum previsto mostra número', () => {
    for (const m of mapa) {
      expect(m.resumo.length).toBeGreaterThan(10);
      if (m.estado !== 'ativo') expect(m.numeros).toHaveLength(0);
    }
  });

  it('o mapa é um desenho onde cada módulo abre a janela do setor', () => {
    const componente = readFileSync('src/site/mapa-gestao.tsx', 'utf8');
    expect(componente).toContain('viewBox');
    // O estado precisa estar escrito, não só na cor.
    expect(componente).toContain('ROTULO_ESTADO');
    // A seleção vai na URL, para o voltar funcionar e o setor poder ser enviado por link.
    expect(componente).toContain('?setor=');
    // O card abre ao lado do módulo, dentro do desenho, e ele todo leva para a tela do módulo.
    expect(componente).toContain('mapa-mini');
    expect(componente).toContain('mapa-mini-link');
    const pagina = readFileSync('app/diretoria/mapa/page.tsx', 'utf8');
    expect(pagina).toContain('searchParams');
    expect(pagina).toContain('setor={setor ?? null}');
  });

  // A data é lida do texto, sem `new Date(hoje)`: o servidor não roda no fuso de São Paulo e um
  // Date construído do texto puxaria o dia para trás.
  it('a lista do centro anuncia hoje, amanhã e depois o dia da semana', () => {
    expect(quandoEscrito('2026-12-25', '2026-12-25')).toBe('hoje');
    expect(quandoEscrito('2026-12-26', '2026-12-25')).toBe('amanhã');
    expect(quandoEscrito('2026-12-27', '2026-12-25')).toBe('dom 27');
    // Vira o mês e vira o ano sem tropeçar.
    expect(quandoEscrito('2027-01-01', '2026-12-31')).toBe('amanhã');
    expect(quandoEscrito('2027-01-02', '2026-12-31')).toBe('sáb 2');
  });

  it('o centro do mapa é a agenda: hoje e os próximos compromissos', () => {
    const componente = readFileSync('src/site/mapa-gestao.tsx', 'utf8');
    expect(componente).toContain('mapa-centro-agenda');
    expect(componente).toContain('mapa-ag-hoje');
    // Sem compromisso, a tela diz isso, em vez de mostrar uma lista vazia.
    expect(componente).toContain('Nenhum compromisso marcado');
    const fonte = readFileSync('src/painel/mapa_gestao.ts', 'utf8');
    // A lista junta eventos da associação e visitas de Food Truck, na ordem da data.
    expect(fonte).toContain('eventos_associacao');
    expect(fonte).toContain('agendamentos_food_truck');
    expect(fonte).toContain("exigir(c, ctx, 'agenda.ver')");
  });

  it('o alvo de toque do módulo é maior que o ponto desenhado', () => {
    const componente = readFileSync('src/site/mapa-gestao.tsx', 'utf8');
    const alvo = Number(/mapa-no-alvo[^>]*r=\{(\d+)\}/.exec(componente)![1]);
    const ponto = Number(/mapa-no-ponto[^>]*r=\{(\d+)\}/.exec(componente)![1]);
    expect(alvo).toBeGreaterThan(ponto);
  });

  it('o Food Truck mostra o resumo pedido: fornecedores, visitas, faltas e fila', () => {
    const fonte = readFileSync('src/painel/mapa_gestao.ts', 'utf8');
    for (const r of ['Fornecedores', 'Visitas marcadas', 'Faltas a tratar', 'Na fila']) {
      expect(fonte).toContain(r);
    }
    // Reaproveita os indicadores do módulo, para os dois lugares nunca divergirem.
    expect(fonte).toContain('indicadoresFoodTruck');
  });

  it('estoque e frota contam para o Administrativo, não para o Patrimônio', () => {
    const fonte = readFileSync('src/painel/mapa_gestao.ts', 'utf8');
    const admin = fonte.slice(fonte.indexOf("id: 'administrativo'"), fonte.indexOf("id: 'agenda'"));
    expect(admin).toContain("'estoque'");
    expect(admin).toContain("'veiculos'");
    const patrimonio = fonte.slice(fonte.indexOf("id: 'patrimonio'"), fonte.indexOf("id: 'food_truck'"));
    expect(patrimonio).not.toContain("'estoque'");
    expect(patrimonio).not.toContain("'veiculos'");
  });

  it('a tela da Diretoria roda sem o menu lateral', () => {
    const layout = readFileSync('app/diretoria/layout.tsx', 'utf8');
    expect(layout).toContain('semLateral');
  });
});
