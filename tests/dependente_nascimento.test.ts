import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bancos, fecharBancos, novaOrganizacao, novoUsuario } from './apoio.js';
import { adicionarParticipante } from '../src/identidade/participacoes.js';
import { criarLicenca, definirModulo } from '../src/plataforma/servico.js';
import { criarUnidade } from '../src/cadastro/servico.js';
import { decidirItemFicha, incluirItemFicha, resumoMoradores, validarItemFicha } from '../src/cadastro/ficha.js';
import { ErroAutorizacao, ErroValidacao } from '../src/nucleo/erros.js';

const app = bancos.app;
afterAll(fecharBancos);

describe('dependente: data de nascimento e sexo', () => {
  let admin: { organizacaoId: string; usuarioId: string };
  let outroAdmin: { organizacaoId: string; usuarioId: string };
  let unidadeId: string;

  beforeAll(async () => {
    const org = await novaOrganizacao();
    await criarLicenca(bancos.plataforma, { organizacaoId: org.id, tipo: 'especial', modulos: ['cadastro_basico'], validaDe: '2020-01-01' });
    await definirModulo(bancos.plataforma, org.id, 'cadastro_basico', true);
    admin = { organizacaoId: org.id, usuarioId: org.admin.id };
    const outro = await novoUsuario('dep-outro-admin');
    await adicionarParticipante(app, admin, { email: outro.email, papeis: ['administrador'] });
    outroAdmin = { organizacaoId: org.id, usuarioId: outro.id };
    unidadeId = await criarUnidade(app, admin, { identificador: 'D-1', tipo: 'casa', agrupamento: 'D' });
  });

  it('exige data de nascimento e sexo do dependente', () => {
    expect(() => validarItemFicha('dependente', { nome: 'Filho', parentesco: 'filho' })).toThrow(ErroValidacao);
    expect(() => validarItemFicha('dependente', { nome: 'Filho', parentesco: 'filho', nascimento: '2015-03-02' })).toThrow(ErroValidacao);
    expect(validarItemFicha('dependente', { nome: 'Filho', parentesco: 'filho', nascimento: '2015-03-02', sexo: 'nao_informado' }))
      .toMatchObject({ nome: 'Filho', nascimento: '2015-03-02', sexo: 'nao_informado' });
  });

  it('dependente validado entra nas estatísticas (criança e sexo)', async () => {
    const id = await incluirItemFicha(app, admin, unidadeId, 'dependente', { nome: 'Filha', parentesco: 'filho', nascimento: '2016-06-01', sexo: 'feminino' });
    await decidirItemFicha(app, outroAdmin, id, 'incluir');
    const r = await resumoMoradores(app, admin);
    expect(r.total).toBe(1);
    expect(r.mulheres).toBe(1);
    expect(r.criancas).toBe(1);
  });
});

describe('tela: dependentes sem data de nascimento', () => {
  it('lista o antigo, grava data e sexo, e recusa dado inválido e quem não tem permissão', async () => {
    const { listarDependentesSemDados, informarDadosDependente } = await import('../src/cadastro/dependentes_sem_dados.js');
    const { comOrganizacao } = await import('../src/nucleo/db.js');
    const org = await novaOrganizacao();
    await criarLicenca(bancos.plataforma, { organizacaoId: org.id, tipo: 'especial', modulos: ['cadastro_basico'], validaDe: '2020-01-01' });
    await definirModulo(bancos.plataforma, org.id, 'cadastro_basico', true);
    const ctx = { organizacaoId: org.id, usuarioId: org.admin.id };
    const unidade = await criarUnidade(app, ctx, { identificador: 'L-1', tipo: 'casa', agrupamento: 'L' });
    // Cadastro antigo: dependente sem linha em dependente_dados.
    const antigoId = await comOrganizacao(app, org.id, async (c) =>
      (await c.query(
        `INSERT INTO cadastro.ficha_itens (organizacao_id, unidade_id, categoria, dados, estado, solicitado_por)
         VALUES ($1, $2, 'dependente', '{"nome":"Antigo","parentesco":"filho"}', 'pendente', $3) RETURNING id`,
        [org.id, unidade, org.admin.id],
      )).rows[0].id as string,
    );
    let lista = await listarDependentesSemDados(app, ctx);
    expect(lista.map((d) => d.id)).toContain(antigoId);

    await expect(informarDadosDependente(app, ctx, antigoId, '2099-01-01', 'feminino')).rejects.toBeInstanceOf(ErroValidacao);
    await expect(informarDadosDependente(app, ctx, antigoId, '2015-03-02', 'xyz')).rejects.toBeInstanceOf(ErroValidacao);

    const comum = await novoUsuario('dep-tela-comum');
    await expect(informarDadosDependente(app, { organizacaoId: org.id, usuarioId: comum.id }, antigoId, '2015-03-02', 'feminino')).rejects.toBeInstanceOf(ErroAutorizacao);

    await informarDadosDependente(app, ctx, antigoId, '2015-03-02', 'feminino');
    lista = await listarDependentesSemDados(app, ctx);
    expect(lista.map((d) => d.id)).not.toContain(antigoId);
  });
});

describe('dependente: e-mail opcional', () => {
  it('aceita sem e-mail, aceita e-mail válido em minúsculas e recusa e-mail inválido', () => {
    const base = { nome: 'Filho', parentesco: 'filho', nascimento: '2015-03-02', sexo: 'nao_informado' };
    expect(validarItemFicha('dependente', base)).not.toHaveProperty('email');
    expect(validarItemFicha('dependente', { ...base, email: 'Filho@Teste.Invalid' })).toMatchObject({ email: 'filho@teste.invalid' });
    expect(() => validarItemFicha('dependente', { ...base, email: 'sem-arroba' })).toThrow(ErroValidacao);
  });
});
