import { contextoObras, pedidoConfirmado, aceitarTodosPreRequisitos } from './apoio_mudanca.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bancos, fecharBancos, novaOrganizacao, novoUsuario } from './apoio.js';
import { adicionarParticipante } from '../src/identidade/participacoes.js';
import { criarLicenca, definirModulo } from '../src/plataforma/servico.js';
import { criarUnidade, minhasUnidades, vincularPessoa } from '../src/cadastro/servico.js';
import { ErroAutorizacao } from '../src/nucleo/erros.js';
import {
  anexarDocumentoMudanca, decidirAutorizacaoMudanca, decisaoPdfMudanca, decidirComunicadoSaida,
  registrarComunicadoSaida, solicitarAutorizacaoMudanca,
} from '../src/servicos/servico.js';

const app = bancos.app;
const amanha = () => new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);
const PDF = Buffer.concat([Buffer.from('%PDF-1.4\n'), Buffer.alloc(40, 0x20)]);

describe('decisão da autorização de mudança em PDF', () => {
  let org: Awaited<ReturnType<typeof novaOrganizacao>>;
  let outra: Awaited<ReturnType<typeof novaOrganizacao>>;
  let admin: { organizacaoId: string; usuarioId: string };
  let residente: { organizacaoId: string; usuarioId: string };
  let aprovar: { id: string; protocolo: string };
  let recusar: { id: string; protocolo: string };

  beforeAll(async () => {
    org = await novaOrganizacao();
    outra = await novaOrganizacao();
    for (const o of [org, outra]) {
      await criarLicenca(bancos.plataforma, { organizacaoId: o.id, tipo: 'especial', modulos: ['portal_morador', 'cadastro_basico'], validaDe: '2020-01-01' });
      await definirModulo(bancos.plataforma, o.id, 'portal_morador', true);
      await definirModulo(bancos.plataforma, o.id, 'cadastro_basico', true);
    }
    admin = { organizacaoId: org.id, usuarioId: org.admin.id };
    const m = await novoUsuario('decisao-res');
    await adicionarParticipante(app, admin, { email: m.email, papeis: ['morador'] });
    residente = { organizacaoId: org.id, usuarioId: m.id };
    const un = await criarUnidade(app, admin, { identificador: 'DEC-01', tipo: 'casa' });
    await vincularPessoa(app, admin, { unidadeId: un, email: m.email, tipo: 'locatario' });
    const v = (await minhasUnidades(app, residente))[0].vinculoId;
    await registrarComunicadoSaida(app, residente, { vinculoId: v, dataSaida: amanha() });
    const sid = (await bancos.dono.query('SELECT id FROM servicos.comunicados_saida WHERE organizacao_id = $1', [org.id])).rows[0].id;
    await decidirComunicadoSaida(app, admin, sid, 'validado');

    const pa = await pedidoConfirmado(app, org, { nome: 'Aprovado Teste', email: 'ap@teste.invalid', unidade: 'dec-01', dataPrevista: amanha() });
    await anexarDocumentoMudanca(app, org.id, { protocolo: pa, email: 'ap@teste.invalid', tipo: 'documento_identidade', nome: 'rg.pdf', dados: PDF });
    await anexarDocumentoMudanca(app, org.id, { protocolo: pa, email: 'ap@teste.invalid', tipo: 'contrato_aluguel', nome: 'aluguel.pdf', dados: PDF });
    aprovar = { protocolo: pa, id: (await bancos.dono.query('SELECT id FROM servicos.autorizacoes_mudanca WHERE protocolo = $1', [pa])).rows[0].id };

    const pr = await pedidoConfirmado(app, org, { nome: 'Recusado Teste', email: 're@teste.invalid', unidade: 'NAO-EXISTE', dataPrevista: amanha() });
    recusar = { protocolo: pr, id: (await bancos.dono.query('SELECT id FROM servicos.autorizacoes_mudanca WHERE protocolo = $1', [pr])).rows[0].id };
  });
  afterAll(fecharBancos);

  it('pedido em aberto ainda não tem decisão emitida', async () => {
    expect(await decisaoPdfMudanca(app, admin, aprovar.id)).toBeNull();
  });

  it('aprovação emite PDF com a decisão e os requisitos', async () => {
    await aceitarTodosPreRequisitos(org, 'DEC-01');
    await decidirAutorizacaoMudanca(app, await contextoObras(org), aprovar.id, 'aprovada');
    const pdf = await decisaoPdfMudanca(app, admin, aprovar.id);
    expect(pdf).not.toBeNull();
    const texto = pdf!.toString('latin1');
    expect(pdf!.subarray(0, 5).toString('latin1')).toBe('%PDF-');
    expect(texto).toContain('Decisão: APROVADA');
    expect(texto).toContain('Protocolo: ' + aprovar.protocolo);
    expect(texto).toContain('Documento de identidade anexado: sim');
    expect(texto).toContain('Saída anterior validada: sim');
  });

  it('recusa emite PDF com o motivo', async () => {
    await decidirAutorizacaoMudanca(app, admin, recusar.id, 'recusada', 'Unidade não existe no cadastro');
    const texto = (await decisaoPdfMudanca(app, admin, recusar.id))!.toString('latin1');
    expect(texto).toContain('Decisão: RECUSADA');
    expect(texto).toContain('Motivo: Unidade não existe no cadastro');
  });

  it('a decisão emitida não pode ser alterada pela aplicação', async () => {
    await expect(app.query('UPDATE servicos.decisoes_mudanca SET decisao = $1', ['recusada'])).rejects.toThrow();
    await expect(app.query('DELETE FROM servicos.decisoes_mudanca')).rejects.toThrow();
  });

  it('morador e outra organização não leem a decisão', async () => {
    await expect(decisaoPdfMudanca(app, residente, aprovar.id)).rejects.toBeInstanceOf(ErroAutorizacao);
    expect(await decisaoPdfMudanca(app, { organizacaoId: outra.id, usuarioId: outra.admin.id }, aprovar.id)).toBeNull();
  });
});
