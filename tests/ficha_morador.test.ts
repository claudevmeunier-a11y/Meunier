import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bancos, fecharBancos, novaOrganizacao, novoUsuario } from './apoio.js';
import { adicionarParticipante } from '../src/identidade/participacoes.js';
import { criarLicenca, definirModulo } from '../src/plataforma/servico.js';
import { criarUnidade } from '../src/cadastro/servico.js';
import { decidirItemFicha, fichaDaUnidade, incluirItemFicha, validarItemFicha } from '../src/cadastro/ficha.js';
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

  afterAll(async () => {
    await fecharBancos();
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
