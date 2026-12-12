import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bancos, fecharBancos, novaOrganizacao } from './apoio.js';
import { criarLicenca, definirModulo } from '../src/plataforma/servico.js';
import { contextoObras, CPF_TESTE, pedidoConfirmado } from './apoio_mudanca.js';
import { decidirAutorizacaoMudanca } from '../src/servicos/servico.js';
import { ErroAutorizacao } from '../src/nucleo/erros.js';
import { anexarDocumentoMudanca, confirmarContatoMudanca, confirmarEmailMudanca, solicitarAutorizacaoMudanca } from '../src/servicos/servico.js';
import { ErroValidacao } from '../src/nucleo/erros.js';

const app = bancos.app;
const amanha = () => new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);
const PDF = Buffer.concat([Buffer.from('%PDF-1.4\n'), Buffer.alloc(40, 0x20)]);
const semEnvio = async () => {};

describe('autorização de mudança: verificação em etapas', () => {
  let org: Awaited<ReturnType<typeof novaOrganizacao>>;
  let adminCtx: { organizacaoId: string; usuarioId: string };

  beforeAll(async () => {
    org = await novaOrganizacao();
    await criarLicenca(bancos.plataforma, { organizacaoId: org.id, tipo: 'especial', modulos: ['portal_morador', 'cadastro_basico'], validaDe: '2020-01-01' });
    await definirModulo(bancos.plataforma, org.id, 'portal_morador', true);
    await definirModulo(bancos.plataforma, org.id, 'cadastro_basico', true);
    adminCtx = { organizacaoId: org.id, usuarioId: org.admin.id };
  });

  afterAll(async () => {
    await fecharBancos();
  });

  it('recusa CPF inválido e não cria pedido', async () => {
    await expect(solicitarAutorizacaoMudanca(app, org.id, { nome: 'Sem CPF', email: 'cpf@teste.invalid', unidade: 'V-1', dataPrevista: amanha(), cpf: '111.111.111-11', condicao: 'inquilino' }, semEnvio))
      .rejects.toBeInstanceOf(ErroValidacao);
  });

  it('se o e-mail com o código não puder ser enviado, o pedido não é criado', async () => {
    const falha = async () => {
      throw new Error('sem envio');
    };
    await expect(solicitarAutorizacaoMudanca(app, org.id, { nome: 'Falha Envio', email: 'falha@teste.invalid', unidade: 'V-2', dataPrevista: amanha(), cpf: CPF_TESTE, condicao: 'inquilino' }, falha)).rejects.toThrow();
    const n = (await bancos.dono.query("SELECT count(*)::int AS n FROM servicos.autorizacoes_mudanca WHERE email = 'falha@teste.invalid'")).rows[0].n;
    expect(n).toBe(0);
  });

  it('código errado conta tentativa; código certo confirma o e-mail', async () => {
    let codigo = '';
    const protocolo = await solicitarAutorizacaoMudanca(app, org.id, { nome: 'Código', email: 'codigo@teste.invalid', unidade: 'V-3', dataPrevista: amanha(), cpf: CPF_TESTE, condicao: 'inquilino' }, async (_e, c) => {
      codigo = c;
    });
    const errado = codigo === '000000' ? '111111' : '000000';
    await expect(confirmarEmailMudanca(app, org.id, protocolo, 'codigo@teste.invalid', errado)).rejects.toBeInstanceOf(ErroValidacao);
    await confirmarEmailMudanca(app, org.id, protocolo, 'codigo@teste.invalid', codigo);
    const p = (await bancos.dono.query('SELECT email_verificado_em IS NOT NULL AS ok, email_codigo_tentativas AS t FROM servicos.autorizacoes_mudanca WHERE protocolo = $1', [protocolo])).rows[0];
    expect(p.ok).toBe(true);
    expect(p.t).toBe(1);
  });

  it('documentos só entram depois do e-mail verificado e da confirmação de contato', async () => {
    let codigo = '';
    const protocolo = await solicitarAutorizacaoMudanca(app, org.id, { nome: 'Etapas', email: 'etapas@teste.invalid', unidade: 'V-4', dataPrevista: amanha(), cpf: CPF_TESTE, condicao: 'inquilino' }, async (_e, c) => {
      codigo = c;
    });
    await expect(anexarDocumentoMudanca(app, org.id, { protocolo, email: 'etapas@teste.invalid', tipo: 'documento_identidade', nome: 'rg.pdf', dados: PDF }))
      .rejects.toThrow(/código/);
    await confirmarEmailMudanca(app, org.id, protocolo, 'etapas@teste.invalid', codigo);
    await expect(anexarDocumentoMudanca(app, org.id, { protocolo, email: 'etapas@teste.invalid', tipo: 'documento_identidade', nome: 'rg.pdf', dados: PDF }))
      .rejects.toThrow(/administração/);
    const id = (await bancos.dono.query('SELECT id FROM servicos.autorizacoes_mudanca WHERE protocolo = $1', [protocolo])).rows[0].id as string;
    await confirmarContatoMudanca(app, adminCtx, id);
    await expect(anexarDocumentoMudanca(app, org.id, { protocolo, email: 'etapas@teste.invalid', tipo: 'documento_identidade', nome: 'rg.pdf', dados: PDF })).resolves.toBeUndefined();
  });

  it('não confirma contato antes do e-mail verificado', async () => {
    const protocolo = await solicitarAutorizacaoMudanca(app, org.id, { nome: 'Sem Código', email: 'semcodigo@teste.invalid', unidade: 'V-5', dataPrevista: amanha(), cpf: CPF_TESTE, condicao: 'inquilino' }, semEnvio);
    const id = (await bancos.dono.query('SELECT id FROM servicos.autorizacoes_mudanca WHERE protocolo = $1', [protocolo])).rows[0].id as string;
    await expect(confirmarContatoMudanca(app, adminCtx, id)).rejects.toBeInstanceOf(ErroValidacao);
  });

  it('ajudante do teste cria pedido já confirmado', async () => {
    const protocolo = await pedidoConfirmado(app, org, { nome: 'Pronto', email: 'pronto@teste.invalid', unidade: 'V-6', dataPrevista: amanha() });
    expect(protocolo).toMatch(/^MUD-/);
  });

  it('só o Setor de Obras aprova; a administração não consegue aprovar', async () => {
    const protocolo = await pedidoConfirmado(app, org, { nome: 'Obras', email: 'obras@teste.invalid', unidade: 'V-7', dataPrevista: amanha() });
    const id = (await bancos.dono.query('SELECT id FROM servicos.autorizacoes_mudanca WHERE protocolo = $1', [protocolo])).rows[0].id as string;
    await expect(decidirAutorizacaoMudanca(app, adminCtx, id, 'aprovada')).rejects.toBeInstanceOf(ErroAutorizacao);
    await expect(decidirAutorizacaoMudanca(app, await contextoObras(org), id, 'aprovada')).rejects.toThrow('documento de identidade');
  });
});
