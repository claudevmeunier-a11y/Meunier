import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bancos, fecharBancos, novaOrganizacao, novoUsuario } from './apoio.js';
import { adicionarParticipante } from '../src/identidade/participacoes.js';
import { criarLicenca, definirModulo } from '../src/plataforma/servico.js';
import { criarUnidade } from '../src/cadastro/servico.js';
import { decidirItemFicha, incluirItemFicha, resumoMoradores, validarItemFicha } from '../src/cadastro/ficha.js';
import { ErroValidacao } from '../src/nucleo/erros.js';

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
