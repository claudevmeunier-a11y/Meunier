import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bancos, fecharBancos, novaOrganizacao, novoUsuario } from './apoio.js';
import { adicionarParticipante } from '../src/identidade/participacoes.js';
import { criarLicenca, definirModulo } from '../src/plataforma/servico.js';
import { criarUnidade } from '../src/cadastro/servico.js';
import { ciclosDaUnidade, decidirItemFicha, fichaDaUnidade, incluirItemFicha, validarItemFicha } from '../src/cadastro/ficha.js';
import { ErroValidacao } from '../src/nucleo/erros.js';

const app = bancos.app;

describe('ficha: regras do cadastro de morador (sem DB)', () => {
  it('aceita morador com telefone e papel', () => {
    expect(validarItemFicha('morador', { nome: 'Pessoa Teste', telefone: '(00) 00000-0000', papel: 'inquilino' }))
      .toEqual({ nome: 'Pessoa Teste', telefone: '(00) 00000-0000', papel: 'inquilino' });
  });

  it('exige papel válido e descarta datas', () => {
    expect(() => validarItemFicha('morador', { nome: 'X' })).toThrow(ErroValidacao);
    expect(() => validarItemFicha('morador', { nome: 'X', papel: 'visitante' })).toThrow(ErroValidacao);
    expect(validarItemFicha('morador', { nome: 'X', papel: 'dependente', entrada: '2024-01-01' })).toEqual({ nome: 'X', papel: 'dependente' });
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
    const id = await incluirItemFicha(app, admin, unidadeId, 'morador', { nome: 'Pessoa Inquilina', telefone: '000', papel: 'inquilino' });
    await decidirItemFicha(app, outroAdmin, id, 'incluir');
    const ficha = await fichaDaUnidade(app, admin, unidadeId);
    const inquilino = ficha.find((i) => i.categoria === 'inquilino');
    expect(inquilino?.dados).toEqual({ nome: 'Pessoa Inquilina', telefone: '000' });
    expect(inquilino?.estado).toBe('validado');
  });

  it('dependente aceito vira item de dependente só com o nome', async () => {
    const id = await incluirItemFicha(app, admin, unidadeId, 'morador', { nome: 'Pessoa Dependente', papel: 'dependente' });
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

  it('dependente não entra sem ocupação aberta', async () => {
    const id = await incluirItemFicha(app, admin, unidadeId, 'morador', { nome: 'Dependente Antes', papel: 'dependente' });
    await expect(decidirItemFicha(app, outroAdmin, id, 'incluir')).rejects.toBeInstanceOf(ErroValidacao);
  });

  it('responsável aceito abre o ciclo; dependente entra nele', async () => {
    const resp = await incluirItemFicha(app, admin, unidadeId, 'morador', { nome: 'Responsável Teste', telefone: '000', papel: 'responsavel' });
    await decidirItemFicha(app, outroAdmin, resp, 'incluir');
    const dep = await incluirItemFicha(app, admin, unidadeId, 'morador', { nome: 'Dependente Teste', papel: 'dependente' });
    await decidirItemFicha(app, outroAdmin, dep, 'incluir');

    const ciclos = await ciclosDaUnidade(app, admin, unidadeId);
    expect(ciclos).toHaveLength(1);
    expect(ciclos[0].encerradoEm).toBeNull();
    expect(ciclos[0].itens.map((i) => i.categoria).sort()).toEqual(['dependente', 'morador', 'morador', 'responsavel']);
  });

  it('comunicado de saída do responsável fecha o ciclo e os itens, sem apagar nada', async () => {
    await bancos.dono.query('UPDATE cadastro.ficha_itens SET saida_solicitada_em = now() WHERE id = $1', [await autoItem('responsavel')]);
    await decidirItemFicha(app, outroAdmin, await autoItem('responsavel'), 'encerrar');

    const ciclos = await ciclosDaUnidade(app, admin, unidadeId);
    expect(ciclos[0].encerradoEm).not.toBeNull();
    expect(ciclos[0].itens.every((i) => i.encerradoEm !== null)).toBe(true);
    expect(ciclos[0].itens.length).toBeGreaterThanOrEqual(3);
  });

  it('nova entrada abre um novo ciclo e o histórico guarda os dois', async () => {
    const resp = await incluirItemFicha(app, admin, unidadeId, 'morador', { nome: 'Novo Responsável', papel: 'responsavel' });
    await decidirItemFicha(app, outroAdmin, resp, 'incluir');
    const ciclos = await ciclosDaUnidade(app, admin, unidadeId);
    expect(ciclos).toHaveLength(2);
    expect(ciclos[0].encerradoEm).toBeNull();
    expect(ciclos[1].encerradoEm).not.toBeNull();
  });
});

afterAll(async () => {
  await fecharBancos();
});
