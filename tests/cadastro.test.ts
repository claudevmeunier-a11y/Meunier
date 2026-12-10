import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bancos, fecharBancos, novaOrganizacao, novoUsuario } from './apoio.js';
import { adicionarParticipante } from '../src/identidade/participacoes.js';
import { criarLicenca, definirModulo } from '../src/plataforma/servico.js';
import { ErroAutorizacao, ErroValidacao } from '../src/nucleo/erros.js';
import { criarUnidade, encerrarVinculo, listarUnidadesAdmin, minhasUnidades, vincularPessoa } from '../src/cadastro/servico.js';

const app = bancos.app;

describe('cadastro de unidades e vínculos', () => {
  let org: Awaited<ReturnType<typeof novaOrganizacao>>;
  let outra: Awaited<ReturnType<typeof novaOrganizacao>>;
  let admin: { organizacaoId: string; usuarioId: string };
  let mora: { email: string; ctx: { organizacaoId: string; usuarioId: string } };
  let outroMora: { email: string; ctx: { organizacaoId: string; usuarioId: string } };
  let unidadeA: string;
  let unidadeB: string;

  beforeAll(async () => {
    org = await novaOrganizacao();
    outra = await novaOrganizacao();
    for (const o of [org, outra]) {
      await criarLicenca(bancos.plataforma, { organizacaoId: o.id, tipo: 'especial', modulos: ['portal_morador', 'cadastro_basico'], validaDe: '2020-01-01' });
      await definirModulo(bancos.plataforma, o.id, 'portal_morador', true);
      await definirModulo(bancos.plataforma, o.id, 'cadastro_basico', true);
    }
    admin = { organizacaoId: org.id, usuarioId: org.admin.id };
    const m1 = await novoUsuario('mora1');
    const m2 = await novoUsuario('mora2');
    await adicionarParticipante(app, admin, { email: m1.email, papeis: ['morador'] });
    await adicionarParticipante(app, admin, { email: m2.email, papeis: ['morador'] });
    mora = { email: m1.email, ctx: { organizacaoId: org.id, usuarioId: m1.id } };
    outroMora = { email: m2.email, ctx: { organizacaoId: org.id, usuarioId: m2.id } };
    unidadeA = await criarUnidade(app, admin, { identificador: 'Q1-L05', tipo: 'lote', agrupamento: 'Quadra 1', numero: '5' });
    unidadeB = await criarUnidade(app, admin, { identificador: 'Q1-L06', tipo: 'lote', agrupamento: 'Quadra 1', numero: '6' });
  });
  afterAll(fecharBancos);

  it('identificador de unidade não se repete na organização', async () => {
    await expect(criarUnidade(app, admin, { identificador: 'Q1-L05', tipo: 'lote' })).rejects.toBeInstanceOf(ErroValidacao);
  });

  it('recusa tipo de unidade fora da lista', async () => {
    await expect(criarUnidade(app, admin, { identificador: 'X', tipo: 'castelo' })).rejects.toBeInstanceOf(ErroValidacao);
  });

  it('morador sem vínculo não vê unidade alguma', async () => {
    expect(await minhasUnidades(app, mora.ctx)).toEqual([]);
  });

  it('morador não cadastra unidade nem vínculo', async () => {
    await expect(criarUnidade(app, mora.ctx, { identificador: 'Z', tipo: 'lote' })).rejects.toBeInstanceOf(ErroAutorizacao);
    await expect(vincularPessoa(app, mora.ctx, { unidadeId: unidadeA, email: mora.email, tipo: 'proprietario' })).rejects.toBeInstanceOf(ErroAutorizacao);
  });

  it('vínculo aparece em Minha unidade só para a pessoa vinculada', async () => {
    await vincularPessoa(app, admin, { unidadeId: unidadeA, email: mora.email, tipo: 'proprietario' });
    const minhas = await minhasUnidades(app, mora.ctx);
    expect(minhas.map((v) => v.unidade.identificador)).toEqual(['Q1-L05']);
    expect(minhas[0].tipo).toBe('proprietario');
    expect(await minhasUnidades(app, outroMora.ctx)).toEqual([]);
  });

  it('não repete o mesmo vínculo ativo', async () => {
    await expect(vincularPessoa(app, admin, { unidadeId: unidadeA, email: mora.email, tipo: 'proprietario' })).rejects.toBeInstanceOf(ErroValidacao);
  });

  it('só participante ativa da organização pode ser vinculada', async () => {
    const estranho = await novoUsuario('estranho');
    await expect(vincularPessoa(app, admin, { unidadeId: unidadeA, email: estranho.email, tipo: 'morador' })).rejects.toBeInstanceOf(ErroValidacao);
  });

  it('encerrar vínculo tira a unidade de Minha unidade, mas mantém o histórico', async () => {
    const lista = await listarUnidadesAdmin(app, admin);
    const vinculoId = lista.find((x) => x.unidade.id === unidadeA)!.vinculos[0].vinculoId;
    await encerrarVinculo(app, admin, vinculoId);
    expect(await minhasUnidades(app, mora.ctx)).toEqual([]);
    const historico = await bancos.dono.query('SELECT fim FROM cadastro.vinculos WHERE id = $1', [vinculoId]);
    expect(historico.rows[0].fim).not.toBeNull();
  });

  it('o banco recusa data de fim anterior ao início', async () => {
    await expect(
      bancos.dono.query(
        `INSERT INTO cadastro.vinculos (organizacao_id, unidade_id, usuario_id, tipo, inicio, fim)
         VALUES ($1, $2, $3, 'morador', '2026-01-10', '2026-01-01')`,
        [org.id, unidadeB, outroMora.ctx.usuarioId],
      ),
    ).rejects.toThrow();
  });

  it('outra organização não enxerga as unidades', async () => {
    const m = await novoUsuario('cruzado');
    await adicionarParticipante(app, { organizacaoId: outra.id, usuarioId: outra.admin.id }, { email: m.email, papeis: ['morador'] });
    await expect(listarUnidadesAdmin(app, { organizacaoId: outra.id, usuarioId: outra.admin.id })).resolves.toEqual([]);
    expect(await minhasUnidades(app, { organizacaoId: outra.id, usuarioId: m.id })).toEqual([]);
  });
});
