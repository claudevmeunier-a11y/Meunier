import { contextoObras, pedidoConfirmado } from './apoio_mudanca.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bancos, fecharBancos, novaOrganizacao, novoUsuario } from './apoio.js';
import { adicionarParticipante } from '../src/identidade/participacoes.js';
import { criarLicenca, definirModulo } from '../src/plataforma/servico.js';
import { criarUnidade, minhasUnidades, vincularPessoa } from '../src/cadastro/servico.js';
import { ErroAutorizacao, ErroValidacao } from '../src/nucleo/erros.js';
import {
  decidirAutorizacaoMudanca, decidirComunicadoSaida, filaAutorizacoesMudanca, filaComunicadosSaida,
  meusComunicadosSaida, registrarComunicadoSaida, solicitarAutorizacaoMudanca,
} from '../src/servicos/servico.js';

const app = bancos.app;
const amanha = () => new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);

describe('serviços online', () => {
  let org: Awaited<ReturnType<typeof novaOrganizacao>>;
  let outra: Awaited<ReturnType<typeof novaOrganizacao>>;
  let admin: { organizacaoId: string; usuarioId: string };
  let locatario: { organizacaoId: string; usuarioId: string };
  let proprietario: { organizacaoId: string; usuarioId: string };
  let vinculoLocatario: string;
  let vinculoProprietario: string;

  beforeAll(async () => {
    org = await novaOrganizacao();
    outra = await novaOrganizacao();
    for (const o of [org, outra]) {
      await criarLicenca(bancos.plataforma, { organizacaoId: o.id, tipo: 'especial', modulos: ['portal_morador', 'cadastro_basico'], validaDe: '2020-01-01' });
      await definirModulo(bancos.plataforma, o.id, 'portal_morador', true);
      await definirModulo(bancos.plataforma, o.id, 'cadastro_basico', true);
    }
    admin = { organizacaoId: org.id, usuarioId: org.admin.id };
    const loc = await novoUsuario('locatario');
    const prop = await novoUsuario('proprietario');
    await adicionarParticipante(app, admin, { email: loc.email, papeis: ['morador'] });
    await adicionarParticipante(app, admin, { email: prop.email, papeis: ['morador'] });
    locatario = { organizacaoId: org.id, usuarioId: loc.id };
    proprietario = { organizacaoId: org.id, usuarioId: prop.id };
    const unidade = await criarUnidade(app, admin, { identificador: 'SRV-01', tipo: 'apartamento' });
    await vincularPessoa(app, admin, { unidadeId: unidade, email: loc.email, tipo: 'locatario' });
    await vincularPessoa(app, admin, { unidadeId: unidade, email: prop.email, tipo: 'proprietario' });
    vinculoLocatario = (await minhasUnidades(app, locatario))[0].vinculoId;
    vinculoProprietario = (await minhasUnidades(app, proprietario))[0].vinculoId;
  });
  afterAll(fecharBancos);

  it('morador registra comunicado de saída e recebe protocolo', async () => {
    const protocolo = await registrarComunicadoSaida(app, locatario, { vinculoId: vinculoLocatario, dataSaida: amanha() });
    expect(protocolo).toMatch(/^SAI-\d{4}-[0-9A-F]{6}$/);
    const meus = await meusComunicadosSaida(app, locatario);
    expect(meus[0].estado).toBe('aguardando_validacao');
    expect(typeof meus[0].data_saida).toBe('string');
  });

  it('não aceita data no passado nem vínculo de outra pessoa', async () => {
    await expect(registrarComunicadoSaida(app, locatario, { vinculoId: vinculoLocatario, dataSaida: '2000-01-01' })).rejects.toBeInstanceOf(ErroValidacao);
    await expect(registrarComunicadoSaida(app, proprietario, { vinculoId: vinculoLocatario, dataSaida: amanha() })).rejects.toBeInstanceOf(ErroValidacao);
  });

  it('morador não valida o próprio pedido', async () => {
    const fila = await filaComunicadosSaida(app, admin);
    const id = (await bancos.dono.query('SELECT id FROM servicos.comunicados_saida WHERE organizacao_id = $1 LIMIT 1', [org.id])).rows[0].id;
    expect(fila.length).toBeGreaterThan(0);
    expect(typeof fila[0].data_saida).toBe('string');
    await expect(decidirComunicadoSaida(app, locatario, id, 'validado')).rejects.toBeInstanceOf(ErroAutorizacao);
  });

  it('recusa exige motivo', async () => {
    const id = (await bancos.dono.query('SELECT id FROM servicos.comunicados_saida WHERE organizacao_id = $1 LIMIT 1', [org.id])).rows[0].id;
    await expect(decidirComunicadoSaida(app, admin, id, 'recusado')).rejects.toBeInstanceOf(ErroValidacao);
  });

  it('validar encerra ocupação (locatário) mas não a propriedade', async () => {
    const id = (await bancos.dono.query('SELECT id FROM servicos.comunicados_saida WHERE organizacao_id = $1 LIMIT 1', [org.id])).rows[0].id;
    await decidirComunicadoSaida(app, admin, id, 'validado');
    expect(await minhasUnidades(app, locatario)).toEqual([]);
    // proprietário que sai de casa mantém a propriedade
    await registrarComunicadoSaida(app, proprietario, { vinculoId: vinculoProprietario, dataSaida: amanha() });
    const idProp = (await bancos.dono.query("SELECT id FROM servicos.comunicados_saida WHERE organizacao_id = $1 AND usuario_id = $2", [org.id, proprietario.usuarioId])).rows[0].id;
    await decidirComunicadoSaida(app, admin, idProp, 'validado');
    expect((await minhasUnidades(app, proprietario)).map((v) => v.tipo)).toEqual(['proprietario']);
  });

  it('pedido de mudança é público, mas não se aprova sozinho', async () => {
    const protocolo = await pedidoConfirmado(app, org, { nome: 'Maria Teste', email: 'maria@teste.invalid', unidade: 'SRV-02', dataPrevista: amanha() });
    expect(protocolo).toMatch(/^MUD-/);
    const fila = await filaAutorizacoesMudanca(app, admin);
    expect(fila.find((p) => p.protocolo === protocolo)?.estado).toBe('aberta');
  });

  it('valida campos do pedido de mudança', async () => {
    await expect(pedidoConfirmado(app, org, { nome: 'X', email: 'a@b.invalid', unidade: 'U', dataPrevista: amanha() })).rejects.toBeInstanceOf(ErroValidacao);
    await expect(pedidoConfirmado(app, org, { nome: 'Ana', email: 'sem-arroba', unidade: 'U', dataPrevista: amanha() })).rejects.toBeInstanceOf(ErroValidacao);
  });

  it('aprovação exige permissão e pedido aberto', async () => {
    const id = (await bancos.dono.query("SELECT id FROM servicos.autorizacoes_mudanca WHERE organizacao_id = $1 AND unidade_identificador = 'SRV-02'", [org.id])).rows[0].id;
    await expect(decidirAutorizacaoMudanca(app, locatario, id, 'aprovada')).rejects.toBeInstanceOf(ErroAutorizacao);
    await decidirAutorizacaoMudanca(app, admin, id, 'recusada', 'Teste de recusa').catch(() => undefined);
    await expect(decidirAutorizacaoMudanca(app, await contextoObras(org), id, 'aprovada')).rejects.toBeInstanceOf(ErroValidacao);
  });

  it('outra organização não vê as filas', async () => {
    const adminOutra = { organizacaoId: outra.id, usuarioId: outra.admin.id };
    expect(await filaComunicadosSaida(app, adminOutra)).toEqual([]);
    expect(await filaAutorizacoesMudanca(app, adminOutra)).toEqual([]);
  });
});
