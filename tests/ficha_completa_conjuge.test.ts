import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bancos, fecharBancos, novaOrganizacao, novoUsuario } from './apoio.js';
import { adicionarParticipante } from '../src/identidade/participacoes.js';
import { criarLicenca, definirModulo } from '../src/plataforma/servico.js';
import { criarUnidade, vincularPessoa } from '../src/cadastro/servico.js';
import { dadosMoradoresDaUnidade, decidirItemFicha, incluirItemFicha, resumoMoradores, solicitarItemFicha, validarItemFicha } from '../src/cadastro/ficha.js';
import { lerPessoaFicha } from '../src/site/tipos-pessoa.js';

const app = bancos.app;
const CPF_A = '529.982.247-25';
const CPF_B = '111.444.777-35';

describe('ficha completa de cônjuge e dependentes', () => {
  let org: Awaited<ReturnType<typeof novaOrganizacao>>;
  let admin: { organizacaoId: string; usuarioId: string };
  let admin2: { organizacaoId: string; usuarioId: string };
  let morador: { organizacaoId: string; usuarioId: string };
  let unidade: string;

  beforeAll(async () => {
    org = await novaOrganizacao();
    await criarLicenca(bancos.plataforma, { organizacaoId: org.id, tipo: 'especial', modulos: ['portal_morador', 'cadastro_basico'], validaDe: '2020-01-01' });
    await definirModulo(bancos.plataforma, org.id, 'portal_morador', true);
    await definirModulo(bancos.plataforma, org.id, 'cadastro_basico', true);
    admin = { organizacaoId: org.id, usuarioId: org.admin.id };
    const a2 = await novoUsuario('admin2-conj');
    await adicionarParticipante(app, admin, { email: a2.email, papeis: ['administrador'] });
    admin2 = { organizacaoId: org.id, usuarioId: a2.id };
    const m = await novoUsuario('morador-conj');
    await adicionarParticipante(app, admin, { email: m.email, papeis: ['morador'] });
    morador = { organizacaoId: org.id, usuarioId: m.id };
    unidade = await criarUnidade(app, admin, { identificador: 'CONJ-01', tipo: 'casa' });
    await vincularPessoa(app, admin, { unidadeId: unidade, email: m.email, tipo: 'proprietario' });
  });
  afterAll(fecharBancos);

  it('cônjuge exige CPF, nascimento e sexo; dependente tem CPF e telefone opcionais', () => {
    expect(() => validarItemFicha('conjuge', { nome: 'Ana Sintética' })).toThrow('nascimento');
    expect(() => validarItemFicha('conjuge', { nome: 'Ana', nascimento: '1985-02-03', sexo: 'feminino' })).toThrow('CPF do cônjuge');
    expect(() => validarItemFicha('conjuge', { nome: 'Ana', nascimento: '1985-02-03', sexo: 'feminino', cpf: '123' })).toThrow('CPF do cônjuge inválido');
    expect(validarItemFicha('conjuge', { nome: 'Ana', nascimento: '1985-02-03', sexo: 'feminino', cpf: CPF_A, telefone: '17 99999-0000', email: 'ANA@EXEMPLO.INVALID' }))
      .toEqual({ nome: 'Ana', nascimento: '1985-02-03', sexo: 'feminino', cpf: '52998224725', telefone: '17 99999-0000', email: 'ana@exemplo.invalid' });
    expect(validarItemFicha('dependente', { nome: 'Bia', parentesco: 'filha', nascimento: '2018-05-01', sexo: 'feminino' })).not.toHaveProperty('cpf');
    expect(validarItemFicha('contato_emergencia', { nome: 'Tio', telefone: '1', email: 'tio@exemplo.invalid' }).email).toBe('tio@exemplo.invalid');
  });

  it('formulário leva o tipo cônjuge para a categoria certa', () => {
    const fd = new FormData();
    fd.set('tipoPessoa', 'conjuge'); fd.set('nome', 'Ana'); fd.set('cpf', CPF_A); fd.set('cpfConfirmacao', CPF_A);
    expect(lerPessoaFicha(fd, ['conjuge']).categoria).toBe('conjuge');
  });

  it('grava CPF cifrado, exige confirmação, impede CPF repetido na unidade e mostra só os 2 últimos dígitos', async () => {
    const base = { nome: 'Ana Sintética', nascimento: '1985-02-03', sexo: 'feminino', cpf: CPF_A, telefone: '17999990000' };
    await expect(solicitarItemFicha(app, morador, unidade, 'conjuge', { ...base, cpfConfirmacao: CPF_B })).rejects.toThrow('não conferem');
    const conj = await solicitarItemFicha(app, morador, unidade, 'conjuge', { ...base, cpfConfirmacao: CPF_A });
    await expect(incluirItemFicha(app, admin, unidade, 'dependente', { nome: 'Outra', parentesco: 'filha', nascimento: '2010-01-01', sexo: 'feminino', cpf: CPF_A, cpfConfirmacao: CPF_A })).rejects.toThrow('já está cadastrado');
    const dep = await incluirItemFicha(app, admin, unidade, 'dependente', { nome: 'Bia', parentesco: 'filha', nascimento: '2018-05-01', sexo: 'feminino' });
    const bruto = await bancos.dono.query('SELECT cpf_cifrado, cpf_final FROM cadastro.dependente_dados WHERE ficha_item_id = $1', [conj]);
    expect(bruto.rows[0].cpf_final).toBe('25');
    expect(bruto.rows[0].cpf_cifrado).not.toContain('52998224725');
    const dados = await dadosMoradoresDaUnidade(app, admin, unidade);
    expect(dados[conj]).toEqual({ cpfMascarado: '***.***.***-25', nascimento: '1985-02-03', sexo: 'feminino' });
    expect(dados[dep]!.cpfMascarado).toBe('');
    // O CPF não fica no campo de dados do item.
    const item = await bancos.dono.query('SELECT dados FROM cadastro.ficha_itens WHERE id = $1', [conj]);
    expect(item.rows[0].dados).toEqual({ nome: 'Ana Sintética', telefone: '17999990000' });
    // Cônjuge validado entra no perfil dos moradores (sexo e idade).
    await decidirItemFicha(app, admin2, conj, 'incluir');
    expect((await resumoMoradores(app, admin)).mulheres).toBeGreaterThanOrEqual(1);
  });
});
