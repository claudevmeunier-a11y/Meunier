import { afterAll, describe, expect, it } from 'vitest';
import { bancos, fecharBancos, novaOrganizacao, novoUsuario } from './apoio.js';
import { lerDrivvo } from '../src/frota/drivvo.js';
import { montarPainel } from '../src/frota/painel.js';
import { importarDrivvo, lancamentosDoVeiculo, listarFrota } from '../src/frota/servico.js';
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

  it('exige permissão', async () => {
    const { org } = await orgComModulo();
    const ctx = { organizacaoId: org.id, usuarioId: (await novoUsuario('frota_comum')).id };
    await expect(listarFrota(bancos.app, ctx)).rejects.toBeInstanceOf(ErroAutorizacao);
    await expect(importarDrivvo(bancos.app, ctx, CSV, 'km')).rejects.toBeInstanceOf(ErroAutorizacao);
  });
});
