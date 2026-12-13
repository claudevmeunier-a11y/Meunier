import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bancos, fecharBancos, novaOrganizacao, novoUsuario } from './apoio.js';
import { adicionarParticipante } from '../src/identidade/participacoes.js';
import { cadastrarPessoa, definirPapeis, listarPessoas } from '../src/identidade/gestao_usuarios.js';
import { criarLicenca, definirModulo } from '../src/plataforma/servico.js';
import { ErroAutorizacao, ErroValidacao } from '../src/nucleo/erros.js';

const app = bancos.app;

describe('gestão de pessoas e permissões', () => {
  let org: Awaited<ReturnType<typeof novaOrganizacao>>;
  let admin: { organizacaoId: string; usuarioId: string };
  let morador: { organizacaoId: string; usuarioId: string };
  let participacaoMorador: string;

  beforeAll(async () => {
    org = await novaOrganizacao();
    await criarLicenca(bancos.plataforma, { organizacaoId: org.id, tipo: 'especial', modulos: ['cadastro_basico'], validaDe: '2020-01-01' });
    await definirModulo(bancos.plataforma, org.id, 'cadastro_basico', true);
    admin = { organizacaoId: org.id, usuarioId: org.admin.id };
    const m = await novoUsuario('gestao-morador');
    participacaoMorador = await adicionarParticipante(app, admin, { email: m.email, papeis: ['morador'] });
    morador = { organizacaoId: org.id, usuarioId: m.id };
  });

  afterAll(async () => {
    await fecharBancos();
  });

  it('cadastra uma pessoa nova e devolve a senha temporária uma vez', async () => {
    const r = await cadastrarPessoa(app, admin, { email: 'nova.pessoa.teste@example.com', nome: 'Pessoa Teste', papeis: ['morador'] });
    expect(r.senhaTemporaria).toBeTruthy();
    expect(r.senhaTemporaria!.length).toBeGreaterThanOrEqual(12);
    const lista = await listarPessoas(app, admin);
    const nova = lista.find((p) => p.email === 'nova.pessoa.teste@example.com');
    expect(nova?.papeis).toEqual(['morador']);
  });

  it('não cadastra a mesma pessoa duas vezes', async () => {
    await expect(cadastrarPessoa(app, admin, { email: 'nova.pessoa.teste@example.com', nome: 'Outra', papeis: ['morador'] }))
      .rejects.toBeInstanceOf(ErroValidacao);
  });

  it('exige papel e e-mail válido', async () => {
    await expect(cadastrarPessoa(app, admin, { email: 'semarroba', nome: 'Teste', papeis: ['morador'] })).rejects.toBeInstanceOf(ErroValidacao);
    await expect(cadastrarPessoa(app, admin, { email: 'ok.teste@example.com', nome: 'Teste', papeis: [] })).rejects.toBeInstanceOf(ErroValidacao);
  });

  it('morador sem permissão não cadastra nem altera papéis', async () => {
    await expect(cadastrarPessoa(app, morador, { email: 'outra.teste@example.com', nome: 'Outra', papeis: ['morador'] })).rejects.toBeInstanceOf(ErroAutorizacao);
    await expect(definirPapeis(app, morador, participacaoMorador, ['administrador'])).rejects.toBeInstanceOf(ErroAutorizacao);
  });

  it('altera os papéis de uma pessoa', async () => {
    await definirPapeis(app, admin, participacaoMorador, ['morador', 'gestor_sistema']);
    const p = (await listarPessoas(app, admin)).find((x) => x.participacao_id === participacaoMorador);
    expect(p?.papeis).toEqual(['gestor_sistema', 'morador']);
  });

  it('o administrador não pode tirar o próprio papel de administrador', async () => {
    const minha = (await listarPessoas(app, admin)).find((p) => p.email === org.admin.email);
    await expect(definirPapeis(app, admin, minha!.participacao_id, ['morador'])).rejects.toBeInstanceOf(ErroAutorizacao);
  });

  it('isolamento: outra organização não vê as pessoas desta', async () => {
    const outra = await novaOrganizacao();
    await criarLicenca(bancos.plataforma, { organizacaoId: outra.id, tipo: 'especial', modulos: ['cadastro_basico'], validaDe: '2020-01-01' });
    const lista = await listarPessoas(app, { organizacaoId: outra.id, usuarioId: outra.admin.id });
    expect(lista.find((p) => p.participacao_id === participacaoMorador)).toBeUndefined();
  });
});
