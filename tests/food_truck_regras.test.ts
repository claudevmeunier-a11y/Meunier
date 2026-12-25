import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { PARAMETROS_PADRAO, type ParametrosFoodTruck } from '../src/servicos/food_truck_parametros';
import { DIAS_ANTECEDENCIA, numerosDasRegras, perguntasFrequentes } from '../src/servicos/food_truck_regras';
import { motivoJanelaFornecedor, somarDias } from '../src/servicos/food_truck_janela';

const ler = (p: string) => readFileSync(p, 'utf8');

describe('Regras de uso do Food Truck', () => {
  it('tem botão no menu do fornecedor apontando para a tela', () => {
    const menu = ler('src/site/layout-portal.tsx');
    expect(menu).toContain("id: 'ft-regras', rotulo: 'Regras de uso', href: '/portal/food-truck/regras'");
  });

  it('o título da tela é igual ao nome do botão do menu', () => {
    expect(ler('app/portal/food-truck/regras/conteudo.tsx')).toContain('<h1>Regras de uso</h1>');
    expect(ler('app/portal/food-truck/regras/page.tsx')).toContain("title: 'Regras de uso · Golden Park Ecolazer Residence'");
  });

  it('a tela exige a mesma permissão das demais do Food Truck', () => {
    expect(ler('app/portal/food-truck/regras/page.tsx')).toContain("'food_truck.agendar'");
  });

  it('a antecedência divulgada é a mesma que a validação aplica', () => {
    const hoje = '2026-03-10';
    expect(motivoJanelaFornecedor(hoje, somarDias(hoje, DIAS_ANTECEDENCIA), 'avulso', '2026-01-01')).toBeNull();
    expect(motivoJanelaFornecedor(hoje, somarDias(hoje, DIAS_ANTECEDENCIA + 1), 'avulso', '2026-01-01')).toContain(String(DIAS_ANTECEDENCIA));
  });

  it('os números saem da parametrização, e não de valores escritos à mão', () => {
    const outros: ParametrosFoodTruck = {
      ...PARAMETROS_PADRAO,
      vagas: { salgado: 3, doce: 2, livre: 0 },
      horaInicio: 17, horaFim: 23, horaLimite: 14, mesesBloqueio: [2, 4, 8],
    };
    const n = numerosDasRegras(outros);
    expect(n.capacidade).toBe(5);
    expect(n.horario).toBe('17h às 23h');
    expect(n.horaLimite).toBe('14h');
    expect(n.faltas).toContain('2 meses');
    expect(n.faltas).toContain('8 meses');
  });

  it('o FAQ repete a hora limite da organização em vez de um horário fixo', () => {
    const faq = perguntasFrequentes({ ...PARAMETROS_PADRAO, horaLimite: 14 });
    const texto = faq.map((q) => `${q.pergunta} ${q.resposta.join(' ')}`).join(' ');
    expect(texto).toContain('14h');
    expect(texto).not.toContain('16h');
  });

  it('o FAQ separa cancelamento de falta, que é a dúvida que mais gera reclamação', () => {
    const faq = perguntasFrequentes(PARAMETROS_PADRAO);
    const q = faq.find((x) => x.pergunta.includes('cancelar') && x.pergunta.includes('confirmar'));
    expect(q).toBeDefined();
    const resposta = q!.resposta.join(' ');
    expect(resposta).toContain('não gera falta');
    expect(resposta).toContain('fila de espera');
  });

  it('toda pergunta tem resposta e nenhuma se repete', () => {
    const faq = perguntasFrequentes(PARAMETROS_PADRAO);
    expect(faq.length).toBeGreaterThanOrEqual(10);
    for (const q of faq) {
      expect(q.pergunta.endsWith('?')).toBe(true);
      expect(q.resposta.length).toBeGreaterThan(0);
      for (const r of q.resposta) expect(r.trim().length).toBeGreaterThan(20);
    }
    expect(new Set(faq.map((q) => q.pergunta)).size).toBe(faq.length);
  });

  it('descreve a tela de Avaliações como ela funciona de verdade', () => {
    const conteudo = readFileSync('app/portal/food-truck/regras/conteudo.tsx', 'utf8');
    // A funcionalidade existe: a página precisa explicá-la, e não mais avisar que falta.
    expect(conteudo).not.toContain('ainda não estão disponíveis');
    expect(conteudo).toContain('Avaliações');
    expect(conteudo).toMatch(/depois que a visita acontece/);
  });

  it('o Administrativo tem o mesmo botão e a mesma tela de Regras de uso', () => {
    const menu = readFileSync('src/painel/departamentos.ts', 'utf8');
    expect(menu).toContain("href: '/admin/food-truck/regras'");
    expect(menu).toContain("rotulo: 'Regras de uso'");
    // Liberado no menu enxuto do Administrativo, senão o botão não apareceria.
    expect(menu).toMatch(/MENU_ADMINISTRATIVO_LIBERADO[^=]*=[^\]]*'food_truck_regras'/);
  });

  it('a tela do Administrativo reaproveita o conteúdo do fornecedor, não uma cópia', () => {
    const admin = readFileSync('app/admin/food-truck/regras/page.tsx', 'utf8');
    expect(admin).toContain("from '@/app/portal/food-truck/regras/conteudo'");
    expect(admin).toContain('<ConteudoRegras');
    // E continua protegida no servidor pela permissão da Administração.
    expect(admin).toContain("'food_truck.gerenciar'");
  });
});
