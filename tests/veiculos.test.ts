import { afterAll, describe, expect, it } from 'vitest';
import { bancos, fecharBancos, novaOrganizacao, novoUsuario } from './apoio.js';
import { cadastrarVeiculo, corrigirVeiculo, listarVeiculos, normalizarPlaca, veiculosDaMinhaUnidade } from '../src/servicos/veiculos.js';
import { criarUnidade, TIPOS_UNIDADE, vincularPessoa } from '../src/cadastro/servico.js';
import { ErroAutorizacao, ErroValidacao } from '../src/nucleo/erros.js';
import { criarLicenca, definirModulo } from '../src/plataforma/servico.js';

const app = bancos.app;
afterAll(fecharBancos);

async function novaOrgComUnidade() {
  const org = await novaOrganizacao();
  await criarLicenca(bancos.plataforma, { organizacaoId: org.id, tipo: 'especial', modulos: ['cadastro_basico', 'portal_morador'], validaDe: '2020-01-01' });
  await definirModulo(bancos.plataforma, org.id, 'cadastro_basico', true);
  await definirModulo(bancos.plataforma, org.id, 'portal_morador', true);
  const ctx = { organizacaoId: org.id, usuarioId: org.admin.id };
  const unidadeId = await criarUnidade(app, ctx, { identificador: `Casa ${Math.random().toString(36).slice(2, 7)}`, tipo: TIPOS_UNIDADE[0] });
  return { org, ctx, unidadeId };
}

describe('controle de veículos', () => {
  it('normaliza a placa (minúsculas, traço, espaço)', () => {
    expect(normalizarPlaca('abc-1d23')).toBe('ABC1D23');
    expect(normalizarPlaca('ABC 1234')).toBe('ABC1234');
  });

  it('cadastra, lista e corrige um veículo', async () => {
    const { ctx, unidadeId } = await novaOrgComUnidade();
    const id = await cadastrarVeiculo(app, ctx, { unidadeId, placa: 'abc-1d23', modelo: 'Gol', cor: 'Prata' });
    let lista = await listarVeiculos(app, ctx);
    expect(lista.map((v) => v.placa)).toEqual(['ABC1D23']);
    await corrigirVeiculo(app, ctx, id, { unidadeId, placa: 'ABC1D23', modelo: 'Gol G5', cor: 'Branco' });
    lista = await listarVeiculos(app, ctx);
    expect(lista[0]).toMatchObject({ modelo: 'Gol G5', cor: 'Branco' });
  });

  it('o morador com vínculo vê só os veículos da própria unidade', async () => {
    const { org, ctx, unidadeId } = await novaOrgComUnidade();
    const outra = await criarUnidade(app, ctx, { identificador: 'Casa vizinha', tipo: TIPOS_UNIDADE[0] });
    await cadastrarVeiculo(app, ctx, { unidadeId, placa: 'MNO5P67', modelo: 'Gol', cor: 'Prata' });
    await cadastrarVeiculo(app, ctx, { unidadeId: outra, placa: 'QRS8T90', modelo: 'Uno', cor: 'Azul' });
    await vincularPessoa(app, ctx, { unidadeId, email: org.admin.email, tipo: 'morador' });
    expect((await veiculosDaMinhaUnidade(app, ctx, unidadeId)).map((v) => v.placa)).toEqual(['MNO5P67']);
    expect(await veiculosDaMinhaUnidade(app, ctx, outra)).toEqual([]);
  });

  it('o morador sem vínculo com a unidade não recebe os veículos dela', async () => {
    const { ctx, unidadeId } = await novaOrgComUnidade();
    await cadastrarVeiculo(app, ctx, { unidadeId, placa: 'JKL4M56', modelo: 'Gol', cor: 'Prata' });
    expect(await veiculosDaMinhaUnidade(app, ctx, unidadeId)).toEqual([]);
  });

  it('recusa placa inválida e placa repetida', async () => {
    const { ctx, unidadeId } = await novaOrgComUnidade();
    await expect(cadastrarVeiculo(app, ctx, { unidadeId, placa: '12345', modelo: 'X', cor: 'Y' })).rejects.toBeInstanceOf(ErroValidacao);
    await cadastrarVeiculo(app, ctx, { unidadeId, placa: 'DEF2G34', modelo: 'X', cor: 'Y' });
    await expect(cadastrarVeiculo(app, ctx, { unidadeId, placa: 'def-2g34', modelo: 'X', cor: 'Y' })).rejects.toBeInstanceOf(ErroValidacao);
  });

  it('quem não tem permissão não lista nem cadastra', async () => {
    const { org, unidadeId } = await novaOrgComUnidade();
    const comum = await novoUsuario('veiculo_comum');
    const ctx = { organizacaoId: org.id, usuarioId: comum.id };
    await expect(listarVeiculos(app, ctx)).rejects.toBeInstanceOf(ErroAutorizacao);
    await expect(cadastrarVeiculo(app, ctx, { unidadeId, placa: 'GHI3J45', modelo: 'X', cor: 'Y' })).rejects.toBeInstanceOf(ErroAutorizacao);
  });
});

describe('estoque (casca)', () => {
  it('quem não tem estoque.ver não vê o estoque; o administrador vê', async () => {
    const { org } = await novaOrgComUnidade();
    const comum = await novoUsuario('estoque_comum');
    const { permissoesEfetivas } = await import('../src/autorizacao/permissoes.js');
    const { comOrganizacao } = await import('../src/nucleo/db.js');
    const doAdmin = await comOrganizacao(app, org.id, (c) => permissoesEfetivas(c, { organizacaoId: org.id, usuarioId: org.admin.id }));
    const doComum = await comOrganizacao(app, org.id, (c) => permissoesEfetivas(c, { organizacaoId: org.id, usuarioId: comum.id }));
    expect(doAdmin.has('estoque.ver')).toBe(true);
    expect(doComum.has('estoque.ver')).toBe(false);
  });
});
