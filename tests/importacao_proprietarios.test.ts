import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bancos, fecharBancos, novaOrganizacao, novoUsuario } from './apoio.js';
import { adicionarParticipante } from '../src/identidade/participacoes.js';
import { criarLicenca, definirModulo } from '../src/plataforma/servico.js';
import { criarUnidade } from '../src/cadastro/servico.js';
import {
  analisarCsvProprietarios, confirmarProprietarios, cpfValido, normalizarUnidade, previaProprietarios, proprietariosDaUnidade,
} from '../src/cadastro/proprietarios.js';
import { ErroAutorizacao, ErroValidacao } from '../src/nucleo/erros.js';

const app = bancos.app;
// CPFs sintéticos com dígito verificador válido.
const CSV = [
  'Nome;CPF;Unidade(s);Tipo;E-mail;Telefone;Aprovação;Cadastrado em',
  'Pessoa Um;529.982.247-25;X 01;Proprietário;um@teste.invalid;(17) 99999-0001;Aprovado;01/01/2026',
  'Pessoa Dois;111.444.777-35;X 01;Proprietário;;;Aprovado;01/01/2026',
  'Pessoa Três;390.533.447-05;"X 02, Y1 03";Proprietário;;;Aprovado;01/01/2026',
  'Pessoa Quatro;123.456.789-00;X 01;Proprietário;;;Aprovado;01/01/2026',
  'Pessoa Cinco;935.411.347-80;Z 99;Proprietário;;;Aprovado;01/01/2026',
].join('\n');

describe('análise da lista de proprietários', () => {
  it('normaliza o código da unidade', () => {
    expect(normalizarUnidade('A 01')).toBe('A-1');
    expect(normalizarUnidade('A1 02')).toBe('A1-2');
    expect(normalizarUnidade('B2-22')).toBe('B2-22');
  });

  it('valida o dígito do CPF', () => {
    expect(cpfValido('52998224725')).toBe(true);
    expect(cpfValido('12345678900')).toBe(false);
    expect(cpfValido('11111111111')).toBe(false);
  });

  it('separa várias unidades e marca CPF inválido, sem expor o CPF', () => {
    const { linhas, erroGeral } = analisarCsvProprietarios(CSV);
    expect(erroGeral).toBeUndefined();
    expect(linhas[2].unidades).toEqual(['X-2', 'Y1-3']);
    expect(linhas[3].erros).toContain('CPF inválido');
    expect(JSON.stringify(linhas)).not.toContain('52998224725');
    expect(linhas[0].cpfMascarado).toBe('***.***.***-25');
  });

  it('recusa arquivo sem as colunas obrigatórias', () => {
    expect(analisarCsvProprietarios('Nome;Telefone\nA;1').erroGeral).toContain('CPF');
  });
});

describe('importação de proprietários pela administração', () => {
  let org: Awaited<ReturnType<typeof novaOrganizacao>>;
  let outra: Awaited<ReturnType<typeof novaOrganizacao>>;
  let admin: { organizacaoId: string; usuarioId: string };
  let x1: string;

  beforeAll(async () => {
    org = await novaOrganizacao();
    outra = await novaOrganizacao();
    for (const o of [org, outra]) {
      await criarLicenca(bancos.plataforma, { organizacaoId: o.id, tipo: 'especial', modulos: ['cadastro_basico'], validaDe: '2020-01-01' });
      await definirModulo(bancos.plataforma, o.id, 'cadastro_basico', true);
    }
    admin = { organizacaoId: org.id, usuarioId: org.admin.id };
    x1 = await criarUnidade(app, admin, { identificador: 'X-1', tipo: 'lote' });
    await criarUnidade(app, admin, { identificador: 'X-2', tipo: 'lote' });
    await criarUnidade(app, admin, { identificador: 'Y1-3', tipo: 'lote' });
  });
  afterAll(fecharBancos);

  it('a prévia aponta unidade inexistente e não grava nada', async () => {
    const r = await previaProprietarios(app, admin, CSV);
    expect(r.lancamentos).toBe(4);
    expect(r.linhas.map((l) => l.situacao)).toEqual(['ok', 'ok', 'ok', 'erro', 'erro']);
    expect(r.linhas[4].avisos[0]).toContain('Z-99');
    expect(await proprietariosDaUnidade(app, admin, x1)).toEqual([]);
  });

  it('grava vários proprietários por unidade, com CPF cifrado', async () => {
    expect(await confirmarProprietarios(app, admin, CSV)).toEqual({ lancados: 4, pessoas: 3, ignoradas: 2 });
    const lista = await proprietariosDaUnidade(app, admin, x1);
    expect(lista.map((p) => p.nome)).toEqual(['Pessoa Dois', 'Pessoa Um']);
    expect(lista[1].email).toBe('um@teste.invalid');
    const bruto = await bancos.dono.query('SELECT cpf_cifrado FROM cadastro.proprietarios_unidade WHERE nome = $1', ['Pessoa Um']);
    expect(bruto.rows[0].cpf_cifrado).not.toContain('52998224725');
  });

  it('importar de novo não duplica', async () => {
    expect(await confirmarProprietarios(app, admin, CSV)).toEqual({ lancados: 0, pessoas: 0, ignoradas: 5 });
  });

  it('morador não importa', async () => {
    const m = await novoUsuario('nao-importa-prop');
    await adicionarParticipante(app, admin, { email: m.email, papeis: ['morador'] });
    await expect(confirmarProprietarios(app, { organizacaoId: org.id, usuarioId: m.id }, CSV)).rejects.toBeInstanceOf(ErroAutorizacao);
  });

  it('arquivo inválido não grava', async () => {
    await expect(confirmarProprietarios(app, admin, 'Nome\nA')).rejects.toBeInstanceOf(ErroValidacao);
  });

  it('outra organização não vê os proprietários', async () => {
    const n = await bancos.dono.query('SELECT count(*)::int AS n FROM cadastro.proprietarios_unidade WHERE organizacao_id = $1', [outra.id]);
    expect(n.rows[0].n).toBe(0);
  });
});
