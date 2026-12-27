import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { saudacaoSaoPaulo } from '../src/painel/datas.js';
import { quandoEscrito, estadoDoModulo, estruturaDoMapa, estruturaDoPainelAdministrativo, ESTADOS_MODULO, ROTULO_ESTADO } from '../src/painel/mapa_gestao.js';
import { DEPARTAMENTOS, MENU_ADMINISTRATIVO_LIBERADO, semMenuLateral } from '../src/painel/departamentos.js';

describe('mapa de gestão do Golden Park', () => {
  const mapa = estruturaDoMapa();

  it('não é um módulo da navegação: é página inicial', () => {
    const menu = readFileSync('src/painel/departamentos.ts', 'utf8');
    expect(menu).not.toContain("id: 'mapa_gestao'");
    expect(MENU_ADMINISTRATIVO_LIBERADO).not.toContain('mapa_gestao');
    const area = readFileSync('src/site/area_inicial.ts', 'utf8');
    expect(area).toContain("return '/diretoria/mapa'");
  });

  it('o título da tela e o da aba são o mesmo (regra 20)', () => {
    const pagina = readFileSync('app/diretoria/mapa/page.tsx', 'utf8');
    expect(pagina).toContain('<h1 className="sr-only">Mapa de gestão</h1>');
    expect(pagina).toContain("title: 'Mapa de gestão");
  });

  /** A logomarca do cabeçalho volta para a inicial de cada perfil, não para uma tela fixa. */
  it('a logomarca leva à página inicial do perfil', () => {
    const layout = readFileSync('src/site/admin/layout-admin.tsx', 'utf8');
    expect(layout).toContain('inicio={areaInicialDasPermissoes(permissoes)}');
    const area = readFileSync('src/site/area_inicial.ts', 'utf8');
    expect(area).toContain('export function areaInicialDasPermissoes');
  });

  it('o mapa é tela da Diretoria, com permissão própria e sem menu lateral', () => {
    const pagina = readFileSync('app/diretoria/mapa/page.tsx', 'utf8');
    const layout = readFileSync('app/diretoria/layout.tsx', 'utf8');
    expect(pagina).toContain("permissoes.has('gestao.mapa')");
    // E a permissão nasce com a Diretoria, não com o Administrativo.
    const modelos = readFileSync('src/identidade/modelos.ts', 'utf8');
    const diretoria = modelos.slice(modelos.indexOf("codigo: 'diretoria'"), modelos.indexOf("codigo: 'gestor_sistema'"));
    expect(diretoria).toContain("'gestao.mapa'");
  });

  // A numeração do mapa é por importância dentro de uma associação de moradores, e não pela
  // ordem em que os módulos foram construídos.
  it('ordena por importância: o dia a dia da associação primeiro, conveniências por último', () => {
    const ordem = mapa.map((m) => m.id);
    expect(ordem[0]).toBe('administrativo');
    expect(ordem[1]).toBe('agenda');
    expect(ordem.indexOf('morador')).toBeLessThan(ordem.indexOf('financeiro'));
    expect(ordem.indexOf('financeiro')).toBeLessThan(ordem.indexOf('obras'));
    expect(ordem.indexOf('food_truck')).toBeGreaterThan(ordem.indexOf('juridico'));
    expect(ordem[ordem.length - 1]).toBe('restaurante');
  });

  it('mostra Controle de frota na tela inicial somente para quem tem permissão de consulta', () => {
    const comFrota = estruturaDoPainelAdministrativo(new Set(['gestao.mapa', 'frota.ver']));
    const card = comFrota.find((m) => m.id === 'frota');
    expect(card).toMatchObject({ nome: 'Controle de frota', href: '/admin/frota', estado: 'ativo' });
    expect(comFrota[1]).toBe(card);
    expect(card?.numeros).toEqual([]);
    expect(estruturaDoPainelAdministrativo(new Set(['gestao.mapa'])).some((m) => m.id === 'frota')).toBe(false);
    expect(estruturaDoMapa().some((m) => m.id === 'frota')).toBe(false); // constelação intacta
    expect(MENU_ADMINISTRATIVO_LIBERADO).toContain('frota');
  });

  it('todo módulo tem um dos três estados previstos', () => {
    for (const m of mapa) {
      expect(ESTADOS_MODULO).toContain(m.estado);
      expect(ROTULO_ESTADO[m.estado]).toBeTruthy();
    }
  });

  it('módulo em operação sempre tem para onde levar', () => {
    for (const m of mapa.filter((x) => x.estado === 'ativo')) {
      expect(m.href, `${m.nome} está em operação e precisa de uma tela para abrir`).toBeTruthy();
    }
  });

  /**
   * O coração da regra 11 nesta tela: nenhum módulo pode dizer "em operação" por conta própria.
   * Ou a tela dele está liberada no menu, ou a exceção está nomeada e datada no código.
   */
  it('um módulo só acende por tela liberada no menu ou por confirmação explícita', () => {
    const liberadas = new Set(MENU_ADMINISTRATIVO_LIBERADO);
    for (const m of mapa.filter((x) => x.estado === 'ativo' && x.id !== 'administrativo')) {
      const item = DEPARTAMENTOS.administracao.navegacao.find((n) => n.href === m.href);
      expect(item, `${m.nome} aponta para uma tela que existe na navegação`).toBeTruthy();
      expect(liberadas.has(item!.id), `${m.nome} aponta para uma tela liberada no menu`).toBe(true);
    }
  });

  // Hoje só se trabalha em Administrativo, Agenda e Food Truck.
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

  it('módulo que não está em operação não vira link para lugar nenhum', () => {
    for (const m of mapa) {
      if (m.estado !== 'ativo') expect(m.href).toBeNull();
    }
  });

  it('os módulos da arquitetura estão todos no mapa', () => {
    const nomes = mapa.map((m) => m.nome);
    for (const esperado of ['Food Truck', 'Obras', 'Jurídico', 'Manutenção', 'Segurança', 'Restaurante', 'Morador', 'Financeiro']) {
      expect(nomes).toContain(esperado);
    }
  });

  it('estoque conta para o Administrativo, não para o Patrimônio', () => {
    const fonte = readFileSync('src/painel/mapa_gestao.ts', 'utf8');
    const admin = fonte.slice(fonte.indexOf("id: 'administrativo'"), fonte.indexOf("id: 'agenda'"));
    expect(admin).toContain("'estoque'");
    expect(admin).not.toContain("'veiculos'");
    const patrimonio = fonte.slice(fonte.indexOf("id: 'patrimonio'"), fonte.indexOf("id: 'food_truck'"));
    expect(patrimonio).not.toContain("'estoque'");
    expect(patrimonio).not.toContain("'veiculos'");
  });

  it('o mapa é um painel em blocos, com todos os setores à vista ao mesmo tempo', () => {
    const componente = readFileSync('src/site/mapa-gestao.tsx', 'utf8');
    expect(componente).toContain('painel-mapa-grade');
    expect(componente).toContain('bloco-numeros');
    // O estado vai escrito, não só na cor.
    expect(componente).toContain('ROTULO_ESTADO');
    // O bloco inteiro é o caminho para o módulo; não há mais um setor aberto por vez.
    expect(componente).toContain('bloco-link');
    expect(componente).not.toContain('?setor=');
  });

  it('o bloco maior é a agenda: hoje e os próximos compromissos', () => {
    const componente = readFileSync('src/site/mapa-gestao.tsx', 'utf8');
    expect(componente).toContain('bloco-agenda');
    expect(componente).toContain('ag-topo');
    // Sem compromisso, a tela diz isso, em vez de mostrar uma lista vazia.
    expect(componente).toContain('Nenhum compromisso marcado');
    const fonte = readFileSync('src/painel/mapa_gestao.ts', 'utf8');
    // A lista junta eventos da associação e visitas de Food Truck, na ordem da data.
    expect(fonte).toContain('eventos_associacao');
    expect(fonte).toContain('agendamentos_food_truck');
    expect(fonte).toContain("exigir(c, ctx, 'agenda.ver')");
  });

  it('bloco sem número mostra o resumo, nunca um zero', () => {
    const componente = readFileSync('src/site/mapa-gestao.tsx', 'utf8');
    expect(componente).toContain('modulo.numeros.length > 0');
    expect(componente).toContain('bloco-resumo');
    for (const m of mapa.filter((x) => x.estado !== 'ativo')) {
      expect(m.numeros, `${m.nome} não deve inventar número`).toHaveLength(0);
    }
  });

  it('o padrão do painel está escrito no Design System, com as cores em variáveis', () => {
    const ds = readFileSync('DESIGN_SYSTEM.md', 'utf8');
    expect(ds).toContain('Painel escuro em blocos');
    const css = readFileSync('app/globals.css', 'utf8');
    expect(css).toContain('--pm-ouro');
    expect(css).toContain('.painel-mapa-grade');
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

  it('o Food Truck mostra o resumo pedido: fornecedores, visitas, faltas e fila', () => {
    const fonte = readFileSync('src/painel/mapa_gestao.ts', 'utf8');
    for (const r of ['Fornecedores', 'Visitas marcadas', 'Faltas a tratar', 'Na fila']) {
      expect(fonte).toContain(r);
    }
    // Reaproveita os indicadores do módulo, para os dois lugares nunca divergirem.
    expect(fonte).toContain('indicadoresFoodTruck');
  });

  it('a Agenda mostra números que existem de verdade, do próprio banco', () => {
    const fonte = readFileSync('src/painel/mapa_gestao.ts', 'utf8');
    expect(fonte).toContain('Eventos no mês');
    expect(fonte).toContain('Nos 7 dias');
    expect(fonte).toContain("exigir(c, ctx, 'agenda.ver')");
  });
});

describe('o painel acompanha o que está acontecendo', () => {
  // O painel vive no Início do Administrativo; a tela da Diretoria é a constelação.
  it('a tela se atualiza sozinha a cada 30 segundos', () => {
    const pagina = readFileSync('app/admin/painel/page.tsx', 'utf8');
    expect(pagina).toContain('RecarregarPeriodico');
    expect(pagina).toContain('segundos={30}');
    // Dados sempre frescos: a página não pode ser servida de cache.
    expect(pagina).toContain("export const dynamic = 'force-dynamic'");
  });

  it('a recarga não joga o usuário para o topo nem roda com a aba escondida', () => {
    const c = readFileSync('src/site/recarregar-periodico.tsx', 'utf8');
    // router.refresh() rebusca só os dados do servidor; location.reload() perderia a rolagem.
    expect(c).toContain('router.refresh()');
    expect(c).not.toContain('location.reload');
    expect(c).toContain('visibilityState');
    // E limpa o relógio ao sair da tela, para não deixar temporizador solto.
    expect(c).toContain('clearInterval');
  });
});

describe('cabeçalho do painel', () => {
  it('o topo traz só o nome Golden Park', () => {
    const c = readFileSync('src/site/mapa-gestao.tsx', 'utf8');
    expect(c).toContain('<p className="painel-mapa-topo">Golden Park Ecolazer Residence</p>');
    // Nem logomarca, nem data, nem contagem: a data já está no bloco da agenda, logo abaixo.
    expect(c).not.toContain('painel-mapa-pilula');
    expect(c).not.toContain('/marca/');
  });

  it('o cabeçalho do calendário cumprimenta quem está logado', () => {
    const c = readFileSync('src/site/mapa-gestao.tsx', 'utf8');
    expect(c).toContain('ag-topo-texto');
    expect(c).toContain('${saudacao}, ${nome}!');
    // Sem nome cadastrado, cumprimenta assim mesmo, em vez de deixar vírgula solta.
    expect(c).toContain('${saudacao}!');
    const pagina = readFileSync('app/admin/painel/page.tsx', 'utf8');
    expect(pagina).toContain('nomeDeBoasVindasDaConta');
    expect(pagina).toContain('saudacaoSaoPaulo()');
  });

  it('a saudação segue a hora de São Paulo, não a do servidor', () => {
    const d = readFileSync('src/painel/datas.ts', 'utf8');
    expect(d).toContain('export function saudacaoSaoPaulo');
    expect(d.slice(d.indexOf('saudacaoSaoPaulo'))).toContain('timeZone: FUSO');
  });
});

describe('saudacaoSaoPaulo', () => {
  // 15:00 UTC é meio-dia em São Paulo (UTC-3): boa tarde, não bom dia.
  it('vira para boa tarde ao meio-dia de São Paulo', () => {
    expect(saudacaoSaoPaulo(new Date('2026-12-25T14:59:00Z'))).toBe('Bom dia');
    expect(saudacaoSaoPaulo(new Date('2026-12-25T15:00:00Z'))).toBe('Boa tarde');
  });

  it('vira para boa noite às 18h de São Paulo', () => {
    expect(saudacaoSaoPaulo(new Date('2026-12-25T20:59:00Z'))).toBe('Boa tarde');
    expect(saudacaoSaoPaulo(new Date('2026-12-25T21:00:00Z'))).toBe('Boa noite');
  });

  // Meia-noite em São Paulo são 03:00 UTC do mesmo dia: a madrugada é bom dia.
  it('a madrugada de São Paulo é bom dia', () => {
    expect(saudacaoSaoPaulo(new Date('2026-12-26T03:00:00Z'))).toBe('Bom dia');
  });
});

describe('imports do mapa', () => {
  /**
   * O build de produção usa Turbopack, que não resolve import com extensão `.js` em TypeScript.
   * O typecheck e o vitest aceitam, então o erro só aparecia na Vercel, depois do push.
   */
  it('nenhum arquivo de src/ ou app/ importa com extensão .js', () => {
    const arquivos = execSync("find src app -name '*.ts' -o -name '*.tsx'", { encoding: 'utf8' })
      .split('\n').filter(Boolean);
    const maus: string[] = [];
    for (const arq of arquivos) {
      for (const linha of readFileSync(arq, 'utf8').split('\n')) {
        if (/^\s*import .*from '\.{1,2}\/[^']*\.js';?\s*$/.test(linha)) maus.push(`${arq}: ${linha.trim()}`);
      }
    }
    expect(maus, 'o Turbopack não resolve isto, e o build na Vercel quebra').toEqual([]);
  });
});

describe('o painel é a tela inicial do Administrativo e da Diretoria', () => {
  it('o Início do Administrativo mostra o piloto operacional próprio', () => {
    const p = readFileSync('app/admin/painel/page.tsx', 'utf8');
    expect(p).toContain("permissoes.has('gestao.mapa')");
    expect(p).toContain('<InicioAdministrativo');
    expect(p).toContain('RecarregarPeriodico');
    // Regra 20: o botão do menu chama-se "Início", e o título da tela acompanha.
    expect(p).toContain('<h1>Início</h1>');
  });

  it('conta sem a permissão continua com a tela antiga, nunca sem início', () => {
    const p = readFileSync('app/admin/painel/page.tsx', 'utf8');
    const i = p.indexOf("permissoes.has('gestao.mapa')");
    expect(p.slice(i)).toContain("const verFila = permissoes.has('servicos.decidir')");
  });
});

describe('telas com navegação própria no alto', () => {
  it('o Administrativo inteiro roda sem o menu lateral', () => {
    for (const c of ['/admin', '/admin/painel', '/admin/food-truck', '/admin/food-truck/fornecedores', '/admin/usuarios']) {
      expect(semMenuLateral(c), c).toBe(true);
    }
  });

  it('o portal do fornecedor e as demais telas mantêm o menu lateral', () => {
    // O login do fornecedor não é tocado: ele tem o seu próprio menu lateral.
    expect(semMenuLateral('/portal/food-truck')).toBe(false);
    expect(semMenuLateral('/portal')).toBe(false);
    expect(semMenuLateral('/meu-perfil')).toBe(false);
    // Um caminho que só começa igual não conta.
    expect(semMenuLateral('/administradora')).toBe(false);
  });

  it('a estrutura decide pelo caminho, e não tela por tela', () => {
    const e = readFileSync('src/site/admin/estrutura-admin.tsx', 'utf8');
    expect(e).toContain('semMenuLateral(caminho');
  });
});

describe('nada fica sem caminho quando o menu lateral sai', () => {
  /** Decisão do dono em 26/12/2026: sem linha de atalhos; "Meu perfil" fica na foto do perfil. */
  it('o Início não tem linha de atalhos: nem Regras de uso, nem Meu perfil', () => {
    const p = readFileSync('app/admin/painel/page.tsx', 'utf8');
    expect(p).not.toContain('atalhos={atalhos}');
    const c = readFileSync('src/site/mapa-gestao.tsx', 'utf8');
    expect(c).not.toContain('painel-mapa-atalhos');
    expect(readFileSync('app/globals.css', 'utf8')).not.toContain('painel-mapa-atalhos');
  });

  it('"Sair" fica no menu da foto do perfil quando não há menu lateral', () => {
    const e = readFileSync('src/site/admin/estrutura-admin.tsx', 'utf8');
    expect(e).toContain('naConta && <form action={sairAcao}');
    expect(e).toContain('const naConta = semLateral || menuFornecedor;');
  });

  it('quem administra entra direto no painel, e não no portal do morador', () => {
    const a = readFileSync('src/site/area_inicial.ts', 'utf8');
    const i = a.indexOf("permissoes.has('gestao.mapa')");
    expect(i).toBeGreaterThan(-1);
    expect(a.slice(i, i + 200)).toContain("'/admin/painel'");
    // O morador comum continua no portal.
    expect(a).toContain("return '/portal'");
  });
});
