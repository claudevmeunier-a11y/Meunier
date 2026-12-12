import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bancos, fecharBancos, novaOrganizacao, novoUsuario } from './apoio.js';
import { adicionarParticipante } from '../src/identidade/participacoes.js';
import { criarLicenca, definirModulo } from '../src/plataforma/servico.js';
import { criarUnidade } from '../src/cadastro/servico.js';
import { ciclosDaUnidade, decidirItemFicha, incluirItemFicha } from '../src/cadastro/ficha.js';
import { ErroValidacao } from '../src/nucleo/erros.js';

const app = bancos.app;
let sequencia = 500;
/** CPF sintético com dígitos verificadores válidos. */
function novoCpf() {
  let d = String(++sequencia).padStart(9, '0');
  for (const t of [9, 10]) {
    let soma = 0;
    for (let i = 0; i < t; i++) soma += Number(d[i]) * (t + 1 - i);
    d += String(((soma * 10) % 11) % 10);
  }
  return { cpf: d, cpfConfirmacao: d, nascimento: '1975-03-03', sexo: 'feminino' };
}

describe('proprietário: responsável automático, sem ciclo de ocupação', () => {
  let org: Awaited<ReturnType<typeof novaOrganizacao>>;
  let admin: { organizacaoId: string; usuarioId: string };
  let outroAdmin: { organizacaoId: string; usuarioId: string };
  let unidadeId: string;

  beforeAll(async () => {
    org = await novaOrganizacao();
    await criarLicenca(bancos.plataforma, { organizacaoId: org.id, tipo: 'especial', modulos: ['cadastro_basico'], validaDe: '2020-01-01' });
    await definirModulo(bancos.plataforma, org.id, 'cadastro_basico', true);
    admin = { organizacaoId: org.id, usuarioId: org.admin.id };
    const outro = await novoUsuario('proprietario-outro-admin');
    await adicionarParticipante(app, admin, { email: outro.email, papeis: ['administrador'] });
    outroAdmin = { organizacaoId: org.id, usuarioId: outro.id };
    unidadeId = await criarUnidade(app, admin, { identificador: 'P-1', tipo: 'casa', agrupamento: 'P' });
  });

  const responsaveisAtivos = async () =>
    (await bancos.dono.query(
      "SELECT dados->>'nome' AS nome FROM cadastro.ficha_itens WHERE unidade_id = $1 AND categoria = 'responsavel' AND estado = 'validado' AND encerrado_em IS NULL ORDER BY criado_em",
      [unidadeId],
    )).rows.map((r) => r.nome as string);

  it('proprietário que não mora aceito vira responsável, sem abrir ciclo', async () => {
    const id = await incluirItemFicha(app, admin, unidadeId, 'morador', { nome: 'Proprietária Teste', ...novoCpf(), papel: 'nao_mora', proprietario: 'sim' });
    await decidirItemFicha(app, outroAdmin, id, 'incluir');
    expect(await responsaveisAtivos()).toEqual(['Proprietária Teste']);
    expect(await ciclosDaUnidade(app, admin, unidadeId)).toHaveLength(0);
  });

  it('dependente que fica sozinho abre a ocupação e vira o responsável', async () => {
    const id = await incluirItemFicha(app, admin, unidadeId, 'morador', { nome: 'Dependente Sem Ciclo', ...novoCpf(), papel: 'dependente' });
    await decidirItemFicha(app, outroAdmin, id, 'incluir');
    expect(await responsaveisAtivos()).toEqual(['Dependente Sem Ciclo']);
    const ciclos = await ciclosDaUnidade(app, admin, unidadeId);
    expect(ciclos).toHaveLength(1);
    expect(ciclos[0].encerradoEm).toBeNull();
  });

  it('responsável morador assume do dependente; o ciclo continua aberto', async () => {
    const id = await incluirItemFicha(app, admin, unidadeId, 'morador', { nome: 'Morador Responsável', ...novoCpf(), papel: 'responsavel' });
    await decidirItemFicha(app, outroAdmin, id, 'incluir');
    expect(await responsaveisAtivos()).toEqual(['Morador Responsável']);
    const ciclos = await ciclosDaUnidade(app, admin, unidadeId);
    expect(ciclos).toHaveLength(1);
    expect(ciclos[0].encerradoEm).toBeNull();
  });

  it('saída do responsável com dependente ainda morando: o dependente assume e o ciclo continua', async () => {
    const atual = (await bancos.dono.query(
      "SELECT id FROM cadastro.ficha_itens WHERE unidade_id = $1 AND categoria = 'responsavel' AND estado = 'validado' AND encerrado_em IS NULL AND ciclo_id IS NOT NULL",
      [unidadeId],
    )).rows[0].id as string;
    await bancos.dono.query('UPDATE cadastro.ficha_itens SET saida_solicitada_em = now() WHERE id = $1', [atual]);
    await decidirItemFicha(app, outroAdmin, atual, 'encerrar');
    expect(await responsaveisAtivos()).toEqual(['Dependente Sem Ciclo']);
    expect((await ciclosDaUnidade(app, admin, unidadeId))[0].encerradoEm).toBeNull();
  });

  it('quando o último morador sai, o proprietário volta a ser responsável e o ciclo fecha', async () => {
    const dep = (await bancos.dono.query(
      "SELECT id FROM cadastro.ficha_itens WHERE unidade_id = $1 AND categoria = 'dependente' AND estado = 'validado' AND encerrado_em IS NULL",
      [unidadeId],
    )).rows[0].id as string;
    await bancos.dono.query('UPDATE cadastro.ficha_itens SET saida_solicitada_em = now() WHERE id = $1', [dep]);
    await decidirItemFicha(app, outroAdmin, dep, 'encerrar');

    expect(await responsaveisAtivos()).toEqual(['Proprietária Teste']);
    const ciclos = await ciclosDaUnidade(app, admin, unidadeId);
    expect(ciclos[0].encerradoEm).not.toBeNull();
  });

  it('morador que também é proprietário: ao sair sem outros moradores, o proprietário cadastrado volta', async () => {
    const resp = await incluirItemFicha(app, admin, unidadeId, 'morador', { nome: 'Morador Dono', ...novoCpf(), papel: 'responsavel', proprietario: 'sim' });
    await decidirItemFicha(app, outroAdmin, resp, 'incluir');
    expect(await responsaveisAtivos()).toEqual(['Morador Dono']);

    const atual = (await bancos.dono.query(
      "SELECT id FROM cadastro.ficha_itens WHERE unidade_id = $1 AND categoria = 'responsavel' AND estado = 'validado' AND encerrado_em IS NULL AND ciclo_id IS NOT NULL",
      [unidadeId],
    )).rows[0].id as string;
    await bancos.dono.query('UPDATE cadastro.ficha_itens SET saida_solicitada_em = now() WHERE id = $1', [atual]);
    await decidirItemFicha(app, outroAdmin, atual, 'encerrar');
    expect(await responsaveisAtivos()).toEqual(['Proprietária Teste']);
  });

  it('com inquilino morando, o inquilino é o responsável e o proprietário não assume', async () => {
    const r = await incluirItemFicha(app, admin, unidadeId, 'morador', { nome: 'Responsável Final', ...novoCpf(), papel: 'responsavel' });
    await decidirItemFicha(app, outroAdmin, r, 'incluir');
    const inq = await incluirItemFicha(app, admin, unidadeId, 'morador', { nome: 'Inquilino Teste', telefone: '000', ...novoCpf(), papel: 'inquilino' });
    await decidirItemFicha(app, outroAdmin, inq, 'incluir');
    expect(await responsaveisAtivos()).toEqual(['Responsável Final']);

    const atual = (await bancos.dono.query(
      "SELECT id FROM cadastro.ficha_itens WHERE unidade_id = $1 AND categoria = 'responsavel' AND estado = 'validado' AND encerrado_em IS NULL AND ciclo_id IS NOT NULL",
      [unidadeId],
    )).rows[0].id as string;
    await bancos.dono.query('UPDATE cadastro.ficha_itens SET saida_solicitada_em = now() WHERE id = $1', [atual]);
    await decidirItemFicha(app, outroAdmin, atual, 'encerrar');
    expect(await responsaveisAtivos()).toEqual(['Inquilino Teste']);
  });

  it('o histórico registra quem assumiu a responsabilidade e por quê', async () => {
    const motivos = (await bancos.dono.query(
      "SELECT dados->>'motivo' AS motivo FROM auditoria.eventos WHERE alvo_id = $1 AND acao = 'responsavel_definido' ORDER BY criado_em",
      [unidadeId],
    )).rows.map((r) => r.motivo as string);
    expect(motivos).toContain('dependente_assumiu');
    expect(motivos).toContain('proprietario_assumiu');
    expect(motivos).toContain('inquilino_assumiu');
  });
});

describe('inquilino que mora vira responsável; proprietário volta quando ele sai', () => {
  let org: Awaited<ReturnType<typeof novaOrganizacao>>;
  let admin: { organizacaoId: string; usuarioId: string };
  let outroAdmin: { organizacaoId: string; usuarioId: string };
  let unidadeId: string;

  beforeAll(async () => {
    org = await novaOrganizacao();
    await criarLicenca(bancos.plataforma, { organizacaoId: org.id, tipo: 'especial', modulos: ['cadastro_basico'], validaDe: '2020-01-01' });
    await definirModulo(bancos.plataforma, org.id, 'cadastro_basico', true);
    admin = { organizacaoId: org.id, usuarioId: org.admin.id };
    const outro = await novoUsuario('inquilino-outro-admin');
    await adicionarParticipante(app, admin, { email: outro.email, papeis: ['administrador'] });
    outroAdmin = { organizacaoId: org.id, usuarioId: outro.id };
    unidadeId = await criarUnidade(app, admin, { identificador: 'R-1', tipo: 'casa', agrupamento: 'R' });
  });

  const responsaveis = async () =>
    (await bancos.dono.query(
      "SELECT dados->>'nome' AS nome FROM cadastro.ficha_itens WHERE unidade_id = $1 AND categoria = 'responsavel' AND estado = 'validado' AND encerrado_em IS NULL ORDER BY criado_em",
      [unidadeId],
    )).rows.map((r) => r.nome as string);

  it('proprietário que não mora é responsável; inquilino que entra passa a ser o responsável', async () => {
    const dono = await incluirItemFicha(app, admin, unidadeId, 'morador', { nome: 'Dono Ausente', ...novoCpf(), papel: 'nao_mora', proprietario: 'sim' });
    await decidirItemFicha(app, outroAdmin, dono, 'incluir');
    expect(await responsaveis()).toEqual(['Dono Ausente']);

    const inq = await incluirItemFicha(app, admin, unidadeId, 'morador', { nome: 'Inquilina Teste', telefone: '000', ...novoCpf(), papel: 'inquilino' });
    await decidirItemFicha(app, outroAdmin, inq, 'incluir');
    expect(await responsaveis()).toEqual(['Inquilina Teste']);
  });

  it('quando o inquilino sai, o proprietário volta a ser responsável', async () => {
    const inquilinoUnidade = (await bancos.dono.query(
      "SELECT id FROM cadastro.ficha_itens WHERE unidade_id = $1 AND categoria = 'inquilino' AND estado = 'validado' AND encerrado_em IS NULL",
      [unidadeId],
    )).rows[0].id as string;
    await bancos.dono.query('UPDATE cadastro.ficha_itens SET saida_solicitada_em = now() WHERE id = $1', [inquilinoUnidade]);
    await decidirItemFicha(app, outroAdmin, inquilinoUnidade, 'encerrar');
    expect(await responsaveis()).toEqual(['Dono Ausente']);
  });
});

afterAll(async () => {
  await fecharBancos();
});
