import { afterAll, describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { bancos, fecharBancos, novaOrganizacao, novoUsuario } from './apoio.js';
import { lerDrivvo } from '../src/frota/drivvo.js';
import { montarPainel, resultadoLiquido } from '../src/frota/painel.js';
import { importarDrivvo, importarLoteDrivvo, lancamentosDoVeiculo, listarFrota } from '../src/frota/servico.js';
import { ErroAutorizacao, ErroValidacao } from '../src/nucleo/erros.js';
import { criarLicenca, definirModulo } from '../src/plataforma/servico.js';

afterAll(fecharBancos);

const CSV = `##Vehicle
"Nome","Modelo","Placa"
"Moto de teste","Modelo X","TST1A23"

##Refuelling
"Odômetro (km)","Data","Combustível","Valor total","Valor total"
"1100","2026-02-10 09:00:00","Gasolina","50","0"

##Expense
"Odômetro (km)","Data","Valor total","Tipo de despesa","Parcelas","Primeira parcela"
"0","2026-01-01 08:00:00","400","Financiamento","4","2026-02-05"

##Readings
"Odômetro (km)","Data"
"1000","2026-01-01 08:00:00"
"1200","2026-02-19 08:00:00"
`;

async function orgComModulo() {
  const org = await novaOrganizacao();
  await criarLicenca(bancos.plataforma, { organizacaoId: org.id, tipo: 'especial', modulos: ['cadastro_basico'], validaDe: '2020-01-01' });
  await definirModulo(bancos.plataforma, org.id, 'cadastro_basico', true);
  return { org, ctx: { organizacaoId: org.id, usuarioId: org.admin.id } };
}

describe('controle de frota', () => {
  it('calcula o painel e espalha as parcelas no gráfico', () => {
    const p = montarPainel(lerDrivvo(CSV).lancamentos);
    expect(p).toMatchObject({ registros: 4, custo: 450, receita: 0, saldo: -450, distancia: 200, mediaDiaria: 4 });
    expect(p.custoPorMedida).toBeCloseTo(2.25);
    expect(p.meses.map((m) => [m.mes, m.abastecimento, m.despesa])).toEqual([
      ['2026-02', 50, 100], ['2026-03', 0, 100], ['2026-04', 0, 100], ['2026-05', 0, 100],
    ]);
  });

  it('exibe custo ou receita líquida positiva sem alterar o saldo de origem', () => {
    const lancamentos = lerDrivvo(CSV).lancamentos;
    const p = montarPainel(lancamentos);
    expect(p.saldo).toBe(-450);
    expect(resultadoLiquido(p)).toMatchObject({ titulo: 'Custo líquido', total: 450, porMedida: 2.25 });
    const receita = { tipo: 'receita' as const, data: '2026-02-19', medicao: 0, valor: 600, parcelas: 1, primeiraParcela: null };
    const superavit = montarPainel([...lancamentos, receita]);
    expect(superavit.saldo).toBe(150);
    expect(resultadoLiquido(superavit)).toMatchObject({ titulo: 'Receita líquida', total: 150, porMedida: 0.75 });
    const equilibrado = montarPainel([...lancamentos, { ...receita, valor: 450 }]);
    expect(resultadoLiquido(equilibrado)).toEqual({ titulo: 'Custo líquido', total: 0, porDia: 0, porMedida: 0 });
  });

  it('painel mostra custo e distância, sem receita nem importação, e legenda em linha única', () => {
    const pagina = readFileSync('app/admin/frota/page.tsx', 'utf8');
    expect(pagina).toContain('titulo="Custo"');
    expect(pagina).toContain("'Distância'");
    expect(pagina).not.toContain('titulo="Receita"');
    expect(pagina).not.toContain('<ImportacaoDrivvo');
    expect(pagina).toContain('reais(painel.custo)');
    const css = readFileSync('app/globals.css', 'utf8');
    expect(css).toMatch(/\.frota-legenda \{[^}]*flex-wrap: nowrap/);
    expect(css).toMatch(/\.frota-legenda li \{[^}]*white-space: nowrap/);
  });

  it('recusa arquivo que não é do Drivvo', () => {
    expect(() => lerDrivvo('a,b\n1,2')).toThrow(ErroValidacao);
  });

  it('importa, reimporta sem duplicar e isola por organização', async () => {
    const { ctx } = await orgComModulo();
    await importarDrivvo(bancos.app, ctx, CSV, 'km');
    const { id } = await importarDrivvo(bancos.app, ctx, CSV, 'km');
    expect((await listarFrota(bancos.app, ctx)).map((v) => v.nome)).toEqual(['Moto de teste']);
    expect(await lancamentosDoVeiculo(bancos.app, ctx, id)).toHaveLength(4);
    const outra = await orgComModulo();
    expect(await lancamentosDoVeiculo(bancos.app, outra.ctx, id)).toEqual([]);
  });

  it('bloqueia CSV parcial mesmo com registros novos e preserva IDs, valores e lançamentos locais', async () => {
    const { ctx } = await orgComModulo();
    const { id } = await importarDrivvo(bancos.app, ctx, CSV, 'km');
    await bancos.dono.query(`INSERT INTO frota.lancamentos (organizacao_id, veiculo_id, tipo, data, valor, origem)
      VALUES ($1, $2, 'despesa', '2026-03-01', 25, 'sistema')`, [ctx.organizacaoId, id]);
    const ler = async () => (await bancos.dono.query('SELECT id, valor, origem FROM frota.lancamentos WHERE organizacao_id = $1 AND veiculo_id = $2 ORDER BY id', [ctx.organizacaoId, id])).rows;
    const antes = await ler();
    const parcial = CSV.replace('"1000","2026-01-01 08:00:00"\n', '') + '"1500","2026-03-01 09:00:00"\n"1600","2026-03-02 09:00:00"\n';
    await expect(importarDrivvo(bancos.app, ctx, parcial, 'km')).rejects.toThrow('ausente(s)');
    await expect(importarDrivvo(bancos.app, ctx, CSV.replace('"400"', '"450"'), 'km')).rejects.toBeInstanceOf(ErroValidacao);
    await expect(importarDrivvo(bancos.app, ctx, CSV, 'h')).rejects.toThrow('medidor');
    await expect(importarDrivvo(bancos.app, ctx, CSV.replace('TST1A23', 'TST7B89'), 'km')).rejects.toThrow('placa');
    expect(await ler()).toEqual(antes);
    const completo = CSV + '"1500","2026-03-01 09:00:00"\n';
    const resultado = await importarDrivvo(bancos.app, ctx, completo, 'km');
    expect(resultado).toMatchObject({ novos: 1, preservados: 4, total: 5 });
    expect(await ler()).toHaveLength(6);
    expect(await ler()).toEqual(expect.arrayContaining(antes));
    expect(await importarDrivvo(bancos.app, ctx, completo, 'km')).toMatchObject({ novos: 0, preservados: 5 });
  });

  it('não permite duplicar veículo pela placa e desfaz lote inteiro se algum arquivo for parcial', async () => {
    const { ctx } = await orgComModulo();
    const { id } = await importarDrivvo(bancos.app, ctx, CSV, 'km');
    const outro = CSV.replace('Moto de teste', 'A - carro de teste').replace('TST1A23', 'TST2B34');
    await expect(importarLoteDrivvo(bancos.app, ctx, [outro, CSV.replace('"1000","2026-01-01 08:00:00"\n', '')], 'km')).rejects.toBeInstanceOf(ErroValidacao);
    expect(await listarFrota(bancos.app, ctx)).toHaveLength(1);
    expect(await lancamentosDoVeiculo(bancos.app, ctx, id)).toHaveLength(4);
    await expect(importarDrivvo(bancos.app, ctx, CSV.replace('Moto de teste', 'Outro nome'), 'km')).rejects.toThrow('placa');
    expect(await listarFrota(bancos.app, ctx)).toHaveLength(1);
  });

  it('serializa reimportações concorrentes e preserva a multiplicidade de lançamentos iguais', async () => {
    const { ctx } = await orgComModulo();
    const completo = CSV + '"1200","2026-02-19 08:00:00"\n';
    const resultados = await Promise.all([importarDrivvo(bancos.app, ctx, completo, 'km'), importarDrivvo(bancos.app, ctx, completo, 'km')]);
    expect(resultados.map((r) => r.novos).sort()).toEqual([0, 5]);
    expect(await lancamentosDoVeiculo(bancos.app, ctx, resultados[0].id)).toHaveLength(5);
    await expect(importarDrivvo(bancos.app, ctx, CSV, 'km')).rejects.toBeInstanceOf(ErroValidacao);
  });

  it('reimporta valores decimais arredondados pelo banco sem falsos conflitos', async () => {
    const { ctx } = await orgComModulo();
    const decimal = CSV.replace('"50","0"', '"10.075","0"').replace('"1100"', '"1100.05"');
    await importarDrivvo(bancos.app, ctx, decimal, 'km');
    expect(await importarDrivvo(bancos.app, ctx, decimal, 'km')).toMatchObject({ novos: 0, preservados: 4 });
  });

  it('exige permissão', async () => {
    const { org } = await orgComModulo();
    const ctx = { organizacaoId: org.id, usuarioId: (await novoUsuario('frota_comum')).id };
    await expect(listarFrota(bancos.app, ctx)).rejects.toBeInstanceOf(ErroAutorizacao);
    await expect(importarDrivvo(bancos.app, ctx, CSV, 'km')).rejects.toBeInstanceOf(ErroAutorizacao);
  });
});
