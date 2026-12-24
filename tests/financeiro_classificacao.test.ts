import { describe, expect, it } from 'vitest';
import { classificar } from '../src/financeiro/classificacao.js';
import { calcularIndicadores, provisionar } from '../src/financeiro/indicadores.js';
import { CENTROS_CUSTO, CONTA_A_CLASSIFICAR, DE_PARA, PLANO_CONTAS } from '../src/financeiro/plano.js';
import type { DadosDemonstrativo } from '../src/financeiro/modelo.js';
import { AGRUPADO_PESSOAL, ITENS, ITENS_AGRUPADOS } from '../src/financeiro/nomes.js';

const UNIDADES = 657;

// Valores sintéticos. Contas de origem reais do relatório, para exercitar o de-para.
const exemplo = (): DadosDemonstrativo => ({
  contas: [{ nome: 'Conta corrente', anterior: 1000, creditos: 900, debitos: 700, atual: 1200 }],
  receitas: [
    { nome: 'Taxa associativa do mês', valor: 800 },
    { nome: 'Desconto de pontualidade', valor: -50 },
    { nome: 'Taxa extraordinária', valor: 100 },
    { nome: 'Fundo de investimento', valor: 50 },
  ],
  despesas: [
    { nome: 'PESSOAL', itens: [{ nome: 'Salários Func', valor: 400 }, { nome: 'Adiantamento Salarial Func', valor: 100 }] },
    { nome: 'DESPESAS COM BENFEITORIAS', itens: [{ nome: 'Benfeitoria - Portaria', valor: 150 }] },
    { nome: 'OUTRAS DESPESAS', itens: [{ nome: 'Financ Equip Painel Solar', valor: 30 }] },
    { nome: 'SINISTROS RECEB E REEMBOLSOS', itens: [{ nome: 'Sinistro - Reparos Prediais', valor: 20 }] },
  ],
});

describe('plano de contas', () => {
  it('tem a conta de pendência e códigos únicos', () => {
    expect(PLANO_CONTAS.some((c) => c.codigo === CONTA_A_CLASSIFICAR)).toBe(true);
    expect(new Set(PLANO_CONTAS.map((c) => c.codigo)).size).toBe(PLANO_CONTAS.length);
    expect(new Set(CENTROS_CUSTO.map((c) => c.codigo)).size).toBe(CENTROS_CUSTO.length);
  });

  it('todo destino do de-para existe no plano e todo centro de custo existe', () => {
    const contas = new Set(PLANO_CONTAS.map((c) => c.codigo));
    const centros = new Set(CENTROS_CUSTO.map((c) => c.codigo));
    for (const l of DE_PARA) {
      expect(contas.has(l.codigoDestino), `destino ${l.codigoDestino} de "${l.contaOrigem}"`).toBe(true);
      expect(centros.has(l.centroCustoPadrao), `centro ${l.centroCustoPadrao} de "${l.contaOrigem}"`).toBe(true);
    }
    expect(new Set(DE_PARA.map((l) => l.contaOrigem)).size).toBe(DE_PARA.length);
  });

  it('cobre todos os nomes que o sistema grava, já traduzidos e com o pessoal agregado', () => {
    const chaves = new Set(DE_PARA.map((l) => l.contaOrigem));
    const gravados = new Set(Object.entries(ITENS).map(([cru, traduzido]) => (ITENS_AGRUPADOS.includes(cru) ? AGRUPADO_PESSOAL : traduzido)));
    expect([...gravados].filter((n) => !chaves.has(n))).toEqual([]);
  });

  it('cobre os impostos sobre aplicações, que a importação consolida com outro nome', () => {
    const chaves = new Set(DE_PARA.map((l) => l.contaOrigem));
    expect(chaves.has('Imposto de renda')).toBe(true);
    expect(chaves.has('IOF')).toBe(true);
  });

  it('reduz as contas da contabilidade a um conjunto menor', () => {
    expect(DE_PARA.length).toBeGreaterThan(100);
    expect(new Set(DE_PARA.map((l) => l.codigoDestino)).size).toBeLessThan(DE_PARA.length / 4);
  });
});

describe('classificação', () => {
  it('separa os blocos e consolida contas de mesmo destino', () => {
    const c = classificar(exemplo());
    expect(c.blocos).toEqual({ custeio: 500, investimento: 150, financiamento: 30, passagem: 20 });
    const salarios = c.linhas.find((l) => l.codigo === '3.1.01');
    expect(salarios?.valor).toBe(500);
    expect(salarios?.origens).toHaveLength(2);
    expect(c.pendencias).toEqual([]);
  });

  it('conta desconhecida vira pendência e não quebra a importação', () => {
    const dados = exemplo();
    dados.despesas.push({ nome: 'NOVO GRUPO', itens: [{ nome: 'Conta que a Siscar criou ontem', valor: 70 }] });
    const c = classificar(dados);
    expect(c.pendencias).toEqual(['Conta que a Siscar criou ontem']);
    expect(c.linhas.find((l) => l.codigo === CONTA_A_CLASSIFICAR)?.valor).toBe(70);
    expect(c.blocos.custeio).toBe(570);
  });

  it('o grupo desempata um rótulo que se repete em blocos diferentes', () => {
    const dados: DadosDemonstrativo = {
      contas: [],
      receitas: [{ nome: 'Taxa associativa do mês', valor: 100 }],
      despesas: [
        { nome: 'Conservação e manutenção', itens: [{ nome: 'Quadras e campo', valor: 30 }] },
        { nome: 'Benfeitorias', itens: [{ nome: 'Quadras e campo', valor: 70 }] },
      ],
    };
    const c = classificar(dados);
    expect(c.blocos.custeio).toBe(30);
    expect(c.blocos.investimento).toBe(70);
    expect(c.pendencias).toEqual([]);
  });

  it('a soma classificada é igual à soma do demonstrativo, em centavos', () => {
    const dados = exemplo();
    const total = dados.despesas.flatMap((g) => g.itens).reduce((t, i) => t + Math.round(i.valor * 100), 0);
    const c = classificar(dados);
    expect(c.linhas.reduce((t, l) => t + Math.round(l.valor * 100), 0)).toBe(total);
  });

  it('distribui o gasto pelos centros de custo', () => {
    const c = classificar(exemplo());
    expect(c.porCentroCusto.find((x) => x.centroCusto === 'CC01')?.valor).toBe(150);
    expect(c.porCentroCusto.reduce((t, x) => t + Math.round(x.valor * 100), 0)).toBe(70000);
  });
});

describe('indicadores', () => {
  it('mede a cobertura da taxa sobre o custeio', () => {
    const dados = exemplo();
    const i = calcularIndicadores(dados, classificar(dados), UNIDADES);
    expect(i.receitaOrdinaria).toBe(750); // 800 − 50 de desconto
    expect(i.aporte).toBe(100);

    // Demonstrativos gravados antes da troca de nome continuam somando.
    const comNomeAntigo = { ...dados, receitas: [{ nome: 'Taxa extraordinária', valor: 250 }] };
    const antigo = calcularIndicadores(comNomeAntigo, classificar(comNomeAntigo), UNIDADES);
    expect(antigo.aporte).toBe(250);
    expect(i.recursosDeFundo).toBe(50);
    expect(i.custeio).toBe(500);
    expect(i.coberturaDaTaxa).toBe(150);
    expect(i.resultadoOperacional).toBe(250);
    expect(i.custeioPorUnidade).toBeCloseTo(0.76, 2);
  });

  it('não divide por zero quando o mês não tem custeio', () => {
    const dados: DadosDemonstrativo = { ...exemplo(), despesas: [] };
    const i = calcularIndicadores(dados, classificar(dados), UNIDADES);
    expect(i.coberturaDaTaxa).toBeNull();
  });
});

describe('provisionamento', () => {
  it('troca o pagamento concentrado por 1/12 e corrige o bloco', () => {
    const dados = exemplo();
    const c = provisionar(classificar(dados), [{ codigoConta: '3.1.01', valorAnual: 1200 }]);
    expect(c.linhas.find((l) => l.codigo === '3.1.01')?.valor).toBe(100);
    expect(c.blocos.custeio).toBe(100);
  });

  it('sem despesas anuais declaradas, nada muda', () => {
    const c = classificar(exemplo());
    expect(provisionar(c, [])).toEqual(c);
  });
});
