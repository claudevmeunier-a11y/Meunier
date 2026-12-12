import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bancos, fecharBancos, novaOrganizacao, novoUsuario } from './apoio.js';
import { adicionarParticipante } from '../src/identidade/participacoes.js';
import { criarLicenca, definirModulo } from '../src/plataforma/servico.js';
import { criarUnidade } from '../src/cadastro/servico.js';
import { ciclosDaUnidade, decidirItemFicha, dadosMoradoresDaUnidade, fichaDaUnidade, idadeEm, incluirItemFicha, outrasUnidadesDoCpf, resumoMoradores, validarCpf, validarItemFicha } from '../src/cadastro/ficha.js';
import { ErroValidacao } from '../src/nucleo/erros.js';

const app = bancos.app;
/** CPF sintético com dígitos verificadores válidos. */
const M = { cpf: '111.444.777-35', cpfConfirmacao: '11144477735', nascimento: '1980-05-10', sexo: 'masculino' };
/** Gera CPF sintético com dígitos verificadores válidos, a partir de 9 dígitos. */
let sequencia = 0;
function novoCpf(): { cpf: string; cpfConfirmacao: string; nascimento: string; sexo: string } {
  let d = String(++sequencia).padStart(9, '0');
  for (const t of [9, 10]) {
    let soma = 0;
    for (let i = 0; i < t; i++) soma += Number(d[i]) * (t + 1 - i);
    d += String(((soma * 10) % 11) % 10);
  }
  return { cpf: d, cpfConfirmacao: d, nascimento: '1980-05-10', sexo: 'masculino' };
}


describe('ficha: regras do cadastro de morador (sem DB)', () => {
  it('aceita morador com telefone e papel', () => {
    expect(validarItemFicha('morador', { nome: 'Pessoa Teste', telefone: '(00) 00000-0000', ...M, papel: 'inquilino' }))
      .toEqual({ nome: 'Pessoa Teste', telefone: '(00) 00000-0000', papel: 'inquilino', proprietario: 'nao', cpf: '11144477735', nascimento: '1980-05-10', sexo: 'masculino' });
  });

  it('proprietário que mora é responsável: não pode ser dependente nem inquilino', () => {
    expect(validarItemFicha('morador', { nome: 'X', ...M, papel: 'responsavel', proprietario: 'sim' })).toMatchObject({ papel: 'responsavel', proprietario: 'sim' });
    expect(() => validarItemFicha('morador', { nome: 'X', ...M, papel: 'dependente', proprietario: 'sim' })).toThrow(ErroValidacao);
    expect(() => validarItemFicha('morador', { nome: 'X', ...M, papel: 'inquilino', proprietario: 'sim' })).toThrow(ErroValidacao);
  });

  it('exige papel válido e descarta datas', () => {
    expect(() => validarItemFicha('morador', { nome: 'X' })).toThrow(ErroValidacao);
    expect(() => validarItemFicha('morador', { nome: 'X', ...M, papel: 'visitante' })).toThrow(ErroValidacao);
    expect(validarItemFicha('morador', { nome: 'X', ...M, papel: 'dependente', entrada: '2024-01-01' })).toEqual({ nome: 'X', papel: 'dependente', proprietario: 'nao', cpf: '11144477735', nascimento: '1980-05-10', sexo: 'masculino' });
  });
});

describe('ficha: aceite do morador preenche a ficha da unidade', () => {
  let org: Awaited<ReturnType<typeof novaOrganizacao>>;
  let admin: { organizacaoId: string; usuarioId: string };
  let outroAdmin: { organizacaoId: string; usuarioId: string };
  let unidadeId: string;

  beforeAll(async () => {
    org = await novaOrganizacao();
    await criarLicenca(bancos.plataforma, { organizacaoId: org.id, tipo: 'especial', modulos: ['cadastro_basico'], validaDe: '2020-01-01' });
    await definirModulo(bancos.plataforma, org.id, 'cadastro_basico', true);
    admin = { organizacaoId: org.id, usuarioId: org.admin.id };
    const outro = await novoUsuario('ficha-outro-admin');
    await adicionarParticipante(app, admin, { email: outro.email, papeis: ['administrador'] });
    outroAdmin = { organizacaoId: org.id, usuarioId: outro.id };
    unidadeId = await criarUnidade(app, admin, { identificador: 'M-1', tipo: 'casa', agrupamento: 'M' });
  });

  it('inquilino aceito vira item de inquilino na ficha da unidade', async () => {
    const resp = await incluirItemFicha(app, admin, unidadeId, 'morador', { nome: 'Responsável Inicial', telefone: '000', ...novoCpf(), papel: 'responsavel' });
    await decidirItemFicha(app, outroAdmin, resp, 'incluir');
    const id = await incluirItemFicha(app, admin, unidadeId, 'morador', { nome: 'Pessoa Inquilina', telefone: '000', ...novoCpf(), papel: 'inquilino' });
    await decidirItemFicha(app, outroAdmin, id, 'incluir');
    const ficha = await fichaDaUnidade(app, admin, unidadeId);
    const inquilino = ficha.find((i) => i.categoria === 'inquilino');
    expect(inquilino?.dados).toEqual({ nome: 'Pessoa Inquilina', telefone: '000' });
    expect(inquilino?.estado).toBe('validado');
  });

  it('dependente aceito vira item de dependente só com o nome', async () => {
    const id = await incluirItemFicha(app, admin, unidadeId, 'morador', { nome: 'Pessoa Dependente', ...novoCpf(), papel: 'dependente' });
    await decidirItemFicha(app, outroAdmin, id, 'incluir');
    const ficha = await fichaDaUnidade(app, admin, unidadeId);
    expect(ficha.find((i) => i.categoria === 'dependente')?.dados).toEqual({ nome: 'Pessoa Dependente' });
  });
});

describe('ciclo de ocupação da unidade', () => {
  let org: Awaited<ReturnType<typeof novaOrganizacao>>;
  let admin: { organizacaoId: string; usuarioId: string };
  let outroAdmin: { organizacaoId: string; usuarioId: string };
  let unidadeId: string;

  beforeAll(async () => {
    org = await novaOrganizacao();
    await criarLicenca(bancos.plataforma, { organizacaoId: org.id, tipo: 'especial', modulos: ['cadastro_basico'], validaDe: '2020-01-01' });
    await definirModulo(bancos.plataforma, org.id, 'cadastro_basico', true);
    admin = { organizacaoId: org.id, usuarioId: org.admin.id };
    const outro = await novoUsuario('ciclo-outro-admin');
    await adicionarParticipante(app, admin, { email: outro.email, papeis: ['administrador'] });
    outroAdmin = { organizacaoId: org.id, usuarioId: outro.id };
    unidadeId = await criarUnidade(app, admin, { identificador: 'N-1', tipo: 'casa', agrupamento: 'N' });
  });

  const autoItem = async (categoria: string) =>
    (await bancos.dono.query('SELECT id FROM cadastro.ficha_itens WHERE unidade_id = $1 AND categoria = $2 AND encerrado_em IS NULL', [unidadeId, categoria])).rows[0]?.id as string;

  it('o primeiro morador da unidade precisa ser o responsável', async () => {
    await expect(incluirItemFicha(app, admin, unidadeId, 'morador', { nome: 'Dependente Primeiro', ...novoCpf(), papel: 'dependente' }))
      .rejects.toBeInstanceOf(ErroValidacao);
    await expect(incluirItemFicha(app, admin, unidadeId, 'morador', { nome: 'Inquilino Primeiro', ...novoCpf(), papel: 'inquilino' }))
      .rejects.toBeInstanceOf(ErroValidacao);
  });

  const nomesResponsaveis = async () =>
    (await bancos.dono.query(
      "SELECT dados->>'nome' AS nome FROM cadastro.ficha_itens WHERE unidade_id = $1 AND categoria = 'responsavel' AND estado = 'validado' AND encerrado_em IS NULL ORDER BY criado_em",
      [unidadeId],
    )).rows.map((r) => r.nome as string);

  it('dependente que fica sozinho abre a ocupação e vira o responsável', async () => {
    const outra = await criarUnidade(app, admin, { identificador: 'N-2', tipo: 'casa', agrupamento: 'N' });
    const dono = await incluirItemFicha(app, admin, outra, 'morador', { nome: 'Dono Ausente', ...novoCpf(), papel: 'nao_mora', proprietario: 'sim' });
    await decidirItemFicha(app, outroAdmin, dono, 'incluir');
    const dep = await incluirItemFicha(app, admin, outra, 'morador', { nome: 'Dependente Sozinho', ...novoCpf(), papel: 'dependente' });
    await decidirItemFicha(app, outroAdmin, dep, 'incluir');
    const resp = (await bancos.dono.query(
      "SELECT dados->>'nome' AS nome FROM cadastro.ficha_itens WHERE unidade_id = $1 AND categoria = 'responsavel' AND estado = 'validado' AND encerrado_em IS NULL",
      [outra],
    )).rows.map((r) => r.nome);
    expect(resp).toEqual(['Dependente Sozinho']);
    const ciclos = await ciclosDaUnidade(app, admin, outra);
    expect(ciclos).toHaveLength(1);
    expect(ciclos[0].encerradoEm).toBeNull();
  });

  it('responsável aceito abre o ciclo; dependente entra nele', async () => {
    const resp = await incluirItemFicha(app, admin, unidadeId, 'morador', { nome: 'Responsável Teste', telefone: '000', ...novoCpf(), papel: 'responsavel' });
    await decidirItemFicha(app, outroAdmin, resp, 'incluir');
    const dep = await incluirItemFicha(app, admin, unidadeId, 'morador', { nome: 'Dependente Teste', ...novoCpf(), papel: 'dependente' });
    await decidirItemFicha(app, outroAdmin, dep, 'incluir');

    const ciclos = await ciclosDaUnidade(app, admin, unidadeId);
    expect(ciclos).toHaveLength(1);
    expect(ciclos[0].encerradoEm).toBeNull();
    expect(ciclos[0].itens.map((i) => i.categoria).sort()).toEqual(['dependente', 'morador', 'morador', 'responsavel']);
    expect(await nomesResponsaveis()).toEqual(['Responsável Teste']);
  });

  it('a saída do responsável com dependente morando passa a responsabilidade ao dependente', async () => {
    const atual = await autoItem('responsavel');
    await bancos.dono.query('UPDATE cadastro.ficha_itens SET saida_solicitada_em = now() WHERE id = $1', [atual]);
    await decidirItemFicha(app, outroAdmin, atual, 'encerrar');
    expect(await nomesResponsaveis()).toEqual(['Dependente Teste']);
    expect((await ciclosDaUnidade(app, admin, unidadeId))[0].encerradoEm).toBeNull();
  });

  it('novo responsável morador assume; a saída dele devolve a responsabilidade ao dependente que continua morando', async () => {
    const novo = await incluirItemFicha(app, admin, unidadeId, 'morador', { nome: 'Novo Responsável', ...novoCpf(), papel: 'responsavel' });
    await decidirItemFicha(app, outroAdmin, novo, 'incluir');
    expect(await nomesResponsaveis()).toEqual(['Novo Responsável']);

    const idNovo = (await bancos.dono.query(
      "SELECT id FROM cadastro.ficha_itens WHERE unidade_id = $1 AND categoria = 'responsavel' AND dados->>'nome' = 'Novo Responsável' AND encerrado_em IS NULL",
      [unidadeId],
    )).rows[0].id as string;
    await bancos.dono.query('UPDATE cadastro.ficha_itens SET saida_solicitada_em = now() WHERE id = $1', [idNovo]);
    await decidirItemFicha(app, outroAdmin, idNovo, 'encerrar');
    expect(await nomesResponsaveis()).toEqual(['Dependente Teste']);
  });
});

describe('morador: CPF, idade e estatísticas', () => {
  it('valida CPF pelos dígitos verificadores', () => {
    expect(validarCpf('111.444.777-35')).toBe('11144477735');
    expect(validarCpf('111.444.777-36')).toBeNull();
    expect(validarCpf('111.111.111-11')).toBeNull();
    expect(validarCpf('123')).toBeNull();
  });

  it('calcula idade em anos completos', () => {
    expect(idadeEm('2000-06-15', new Date('2026-06-14T12:00:00Z'))).toBe(25);
    expect(idadeEm('2000-06-15', new Date('2026-06-15T12:00:00Z'))).toBe(26);
  });

  it('rejeita CPF inválido, data futura e sexo fora da lista', () => {
    expect(() => validarItemFicha('morador', { nome: 'X', papel: 'dependente', ...novoCpf(), cpf: '111.444.777-36' })).toThrow(ErroValidacao);
    expect(() => validarItemFicha('morador', { nome: 'X', papel: 'dependente', ...novoCpf(), nascimento: '2999-01-01' })).toThrow(ErroValidacao);
    expect(() => validarItemFicha('morador', { nome: 'X', papel: 'dependente', ...novoCpf(), sexo: 'x' })).toThrow(ErroValidacao);
  });
});

describe('morador: dados sensíveis e estatísticas (banco)', () => {
  let org: Awaited<ReturnType<typeof novaOrganizacao>>;
  let admin: { organizacaoId: string; usuarioId: string };
  let outroAdmin: { organizacaoId: string; usuarioId: string };
  let unidadeId: string;

  beforeAll(async () => {
    org = await novaOrganizacao();
    await criarLicenca(bancos.plataforma, { organizacaoId: org.id, tipo: 'especial', modulos: ['cadastro_basico'], validaDe: '2020-01-01' });
    await definirModulo(bancos.plataforma, org.id, 'cadastro_basico', true);
    admin = { organizacaoId: org.id, usuarioId: org.admin.id };
    const outro = await novoUsuario('estat-outro-admin');
    await adicionarParticipante(app, admin, { email: outro.email, papeis: ['administrador'] });
    outroAdmin = { organizacaoId: org.id, usuarioId: outro.id };
    unidadeId = await criarUnidade(app, admin, { identificador: 'E-1', tipo: 'casa' });
    const resp = await incluirItemFicha(app, admin, unidadeId, 'morador', { nome: 'Adulta', papel: 'responsavel', ...novoCpf(), sexo: 'feminino', nascimento: '1990-01-01' });
    await decidirItemFicha(app, outroAdmin, resp, 'incluir');
    const dep = await incluirItemFicha(app, admin, unidadeId, 'morador', { nome: 'Criança', papel: 'dependente', ...novoCpf(), sexo: 'masculino', nascimento: '2020-01-01' });
    await decidirItemFicha(app, outroAdmin, dep, 'incluir');
  });

  it('CPF nunca aparece em texto: só o final mascarado', async () => {
    const dados = await dadosMoradoresDaUnidade(app, admin, unidadeId);
    const valores = Object.values(dados);
    expect(valores.map((v) => v.cpfMascarado).every((m) => /^\*\*\*\.\*\*\*\.\*\*\*-\d{2}$/.test(m))).toBe(true);
    expect(valores).toHaveLength(2);
    const bruto = (await bancos.dono.query("SELECT dados::text AS t FROM cadastro.ficha_itens WHERE unidade_id = $1", [unidadeId])).rows.map((r) => r.t).join(' ');
    expect(bruto).not.toMatch(/\d{11}/);
    expect(bruto).not.toContain('cpf');
  });

  it('estatísticas contam moradores, sexo, idade média e crianças', async () => {
    const r = await resumoMoradores(app, admin);
    expect(r.total).toBe(2);
    expect(r.mulheres).toBe(1);
    expect(r.homens).toBe(1);
    expect(r.criancas).toBe(1);
    expect(r.idadeMedia).not.toBeNull();
  });
});

describe('morador: mesmo CPF em outra unidade', () => {
  let org: Awaited<ReturnType<typeof novaOrganizacao>>;
  let admin: { organizacaoId: string; usuarioId: string };
  let unidadeA: string;
  let unidadeB: string;

  beforeAll(async () => {
    org = await novaOrganizacao();
    await criarLicenca(bancos.plataforma, { organizacaoId: org.id, tipo: 'especial', modulos: ['cadastro_basico'], validaDe: '2020-01-01' });
    await definirModulo(bancos.plataforma, org.id, 'cadastro_basico', true);
    admin = { organizacaoId: org.id, usuarioId: org.admin.id };
    unidadeA = await criarUnidade(app, admin, { identificador: 'D-1', tipo: 'casa' });
    unidadeB = await criarUnidade(app, admin, { identificador: 'D-2', tipo: 'casa' });
  });

  it('permite o mesmo CPF em outra unidade e avisa qual é a outra', async () => {
    const dup = novoCpf();
    await incluirItemFicha(app, admin, unidadeA, 'morador', { nome: 'Proprietária', papel: 'responsavel', ...dup });
    await expect(incluirItemFicha(app, admin, unidadeB, 'morador', { nome: 'Proprietária', papel: 'responsavel', ...dup })).resolves.toBeTruthy();
    expect(await outrasUnidadesDoCpf(app, admin, dup.cpf, unidadeB)).toEqual(['D-1']);
    expect(await outrasUnidadesDoCpf(app, admin, dup.cpf, unidadeA)).toEqual(['D-2']);
  });

  it('bloqueia o mesmo CPF repetido na mesma unidade', async () => {
    const dup = novoCpf();
    await incluirItemFicha(app, admin, unidadeA, 'morador', { nome: 'Primeira', papel: 'responsavel', ...dup });
    await expect(incluirItemFicha(app, admin, unidadeA, 'morador', { nome: 'Repetida', papel: 'dependente', ...dup })).rejects.toBeInstanceOf(ErroValidacao);
  });
});

describe('morador: confirmação do CPF evita erro de digitação', () => {
  let org: Awaited<ReturnType<typeof novaOrganizacao>>;
  let admin: { organizacaoId: string; usuarioId: string };
  let unidadeId: string;

  beforeAll(async () => {
    org = await novaOrganizacao();
    await criarLicenca(bancos.plataforma, { organizacaoId: org.id, tipo: 'especial', modulos: ['cadastro_basico'], validaDe: '2020-01-01' });
    await definirModulo(bancos.plataforma, org.id, 'cadastro_basico', true);
    admin = { organizacaoId: org.id, usuarioId: org.admin.id };
    unidadeId = await criarUnidade(app, admin, { identificador: 'F-1', tipo: 'casa' });
  });

  it('recusa quando a confirmação não bate', async () => {
    const c = novoCpf();
    const outro = novoCpf();
    await expect(incluirItemFicha(app, admin, unidadeId, 'morador', { nome: 'Digitou Errado', papel: 'responsavel', cpf: c.cpf, cpfConfirmacao: outro.cpf, nascimento: c.nascimento, sexo: c.sexo }))
      .rejects.toBeInstanceOf(ErroValidacao);
  });

  it('recusa quando a confirmação não é enviada', async () => {
    const c = novoCpf();
    await expect(incluirItemFicha(app, admin, unidadeId, 'morador', { nome: 'Sem Confirmação', papel: 'responsavel', cpf: c.cpf, nascimento: c.nascimento, sexo: c.sexo }))
      .rejects.toBeInstanceOf(ErroValidacao);
  });

  it('aceita quando o CPF é digitado de novo igual, com pontuação diferente', async () => {
    const c = novoCpf();
    const formatado = `${c.cpf.slice(0, 3)}.${c.cpf.slice(3, 6)}.${c.cpf.slice(6, 9)}-${c.cpf.slice(9)}`;
    const id = await incluirItemFicha(app, admin, unidadeId, 'morador', { nome: 'Confirmado', papel: 'responsavel', cpf: formatado, cpfConfirmacao: c.cpf, nascimento: c.nascimento, sexo: c.sexo });
    expect(id).toBeTruthy();
  });
});

