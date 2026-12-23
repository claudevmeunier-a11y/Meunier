import { contextoObras, pedidoConfirmado, aceitarTodosPreRequisitos } from './apoio_mudanca.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bancos, fecharBancos, novaOrganizacao, novoUsuario } from './apoio.js';
import { adicionarParticipante } from '../src/identidade/participacoes.js';
import { criarLicenca, definirModulo } from '../src/plataforma/servico.js';
import { criarUnidade, minhasUnidades, vincularPessoa } from '../src/cadastro/servico.js';
import { ErroAutorizacao, ErroValidacao } from '../src/nucleo/erros.js';
import {
  anexarDocumentoMudanca, checklistMudanca, decidirAutorizacaoMudanca, filaAutorizacoesMudanca,
  protocoloPdfMudanca, registrarComunicadoSaida, decidirComunicadoSaida, solicitarAutorizacaoMudanca,
  tipoDocumentoReal,
} from '../src/servicos/servico.js';

const app = bancos.app;
const amanha = () => new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);
const PDF = Buffer.concat([Buffer.from('%PDF-1.4\n'), Buffer.alloc(40, 0x20)]);
const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(40, 1)]);

describe('documentos aceitos', () => {
  it('reconhece PDF e imagens pela assinatura e recusa o resto', () => {
    expect(tipoDocumentoReal(PDF)).toBe('application/pdf');
    expect(tipoDocumentoReal(PNG)).toBe('image/png');
    expect(tipoDocumentoReal(Buffer.from('<html><script>x</script></html>'))).toBeNull();
  });

  it('aceita PDF com quebras de linha antes do cabeçalho e recusa outro conteúdo antes dele', () => {
    expect(tipoDocumentoReal(Buffer.concat([Buffer.from('\n\n'), PDF]))).toBe('application/pdf');
    expect(tipoDocumentoReal(Buffer.concat([Buffer.from('\r\n \t'), PDF]))).toBe('application/pdf');
    // Conteúdo de outro formato antes do cabeçalho não passa por PDF.
    expect(tipoDocumentoReal(Buffer.concat([Buffer.from('<html>x</html>'), PDF]))).toBeNull();
    // Cabeçalho além dos 1024 bytes iniciais também não.
    expect(tipoDocumentoReal(Buffer.concat([Buffer.alloc(1200, 0x20), PDF]))).toBeNull();
  });
});

describe('autorização de mudança: documentos, checklist e PDF', () => {
  let org: Awaited<ReturnType<typeof novaOrganizacao>>;
  let outra: Awaited<ReturnType<typeof novaOrganizacao>>;
  let admin: { organizacaoId: string; usuarioId: string };
  let residente: { organizacaoId: string; usuarioId: string };
  let pedidoSemSaida: { protocolo: string; email: string; id: string };
  let pedidoComSaida: { protocolo: string; email: string; id: string };

  beforeAll(async () => {
    org = await novaOrganizacao();
    outra = await novaOrganizacao();
    for (const o of [org, outra]) {
      await criarLicenca(bancos.plataforma, { organizacaoId: o.id, tipo: 'especial', modulos: ['portal_morador', 'cadastro_basico'], validaDe: '2020-01-01' });
      await definirModulo(bancos.plataforma, o.id, 'portal_morador', true);
      await definirModulo(bancos.plataforma, o.id, 'cadastro_basico', true);
    }
    admin = { organizacaoId: org.id, usuarioId: org.admin.id };
    const m = await novoUsuario('residente-docs');
    await adicionarParticipante(app, admin, { email: m.email, papeis: ['morador'] });
    residente = { organizacaoId: org.id, usuarioId: m.id };
    const unidade = await criarUnidade(app, admin, { identificador: 'DOC-01', tipo: 'casa' });
    await vincularPessoa(app, admin, { unidadeId: unidade, email: m.email, tipo: 'locatario' });
    const vinculo = (await minhasUnidades(app, residente))[0].vinculoId;

    // pedido para unidade com saída anterior validada
    await registrarComunicadoSaida(app, residente, { vinculoId: vinculo, dataSaida: amanha() });
    const idSaida = (await bancos.dono.query('SELECT id FROM servicos.comunicados_saida WHERE organizacao_id = $1', [org.id])).rows[0].id;
    await decidirComunicadoSaida(app, admin, idSaida, 'validado');
    const emailComSaida = 'futuro1@teste.invalid';
    const pCom = await pedidoConfirmado(app, org, { nome: 'Com Saída', email: emailComSaida, unidade: 'doc-01', dataPrevista: amanha() });
    pedidoComSaida = { protocolo: pCom, email: emailComSaida, id: (await bancos.dono.query('SELECT id FROM servicos.autorizacoes_mudanca WHERE protocolo = $1', [pCom])).rows[0].id };

    const emailSem = 'futuro2@teste.invalid';
    const pSem = await pedidoConfirmado(app, org, { nome: 'Sem Saída', email: emailSem, unidade: 'OUTRA-99', dataPrevista: amanha() });
    pedidoSemSaida = { protocolo: pSem, email: emailSem, id: (await bancos.dono.query('SELECT id FROM servicos.autorizacoes_mudanca WHERE protocolo = $1', [pSem])).rows[0].id };
  });
  afterAll(fecharBancos);

  it('o pedido já indica se a saída anterior está validada (sem revelar quem saiu)', async () => {
    const lC = await checklistMudanca(app, admin, pedidoComSaida.id);
    const lS = await checklistMudanca(app, admin, pedidoSemSaida.id);
    expect(lC.saidaAnteriorValidada).toBe(true);
    expect(lS.saidaAnteriorValidada).toBe(false);
  });

  it('anexar documento exige protocolo e e-mail do pedido', async () => {
    await expect(anexarDocumentoMudanca(app, org.id, { protocolo: pedidoComSaida.protocolo, email: 'outro@teste.invalid', tipo: 'documento_identidade', nome: 'rg.pdf', dados: PDF })).rejects.toBeInstanceOf(ErroValidacao);
    await expect(anexarDocumentoMudanca(app, org.id, { protocolo: 'MUD-0000-000000', email: pedidoComSaida.email, tipo: 'documento_identidade', nome: 'rg.pdf', dados: PDF })).rejects.toBeInstanceOf(ErroValidacao);
  });

  it('recusa arquivo que não é PDF/imagem e tipo de documento inválido', async () => {
    await expect(anexarDocumentoMudanca(app, org.id, { protocolo: pedidoComSaida.protocolo, email: pedidoComSaida.email, tipo: 'documento_identidade', nome: 'x.html', dados: Buffer.from('<html></html>') })).rejects.toBeInstanceOf(ErroValidacao);
    await expect(anexarDocumentoMudanca(app, org.id, { protocolo: pedidoComSaida.protocolo, email: pedidoComSaida.email, tipo: 'qualquer', nome: 'x.pdf', dados: PDF })).rejects.toBeInstanceOf(ErroValidacao);
  });

  it('aprovação sem documento de identidade é recusada, com a falta informada', async () => {
    await expect(decidirAutorizacaoMudanca(app, await contextoObras(org), pedidoComSaida.id, 'aprovada')).rejects.toThrow('documento de identidade');
  });

  it('inquilino: sem contrato de aluguel a aprovação é recusada', async () => {
    await anexarDocumentoMudanca(app, org.id, { protocolo: pedidoComSaida.protocolo, email: pedidoComSaida.email, tipo: 'documento_identidade', nome: 'rg.pdf', dados: PDF });
    await expect(decidirAutorizacaoMudanca(app, await contextoObras(org), pedidoComSaida.id, 'aprovada')).rejects.toThrow(/contrato de aluguel/);
  });

  it('inquilino: com identidade, contrato de aluguel e saída validada, a aprovação é permitida', async () => {
    await anexarDocumentoMudanca(app, org.id, { protocolo: pedidoComSaida.protocolo, email: pedidoComSaida.email, tipo: 'contrato_aluguel', nome: 'aluguel.pdf', dados: PDF });
    const l = await checklistMudanca(app, admin, pedidoComSaida.id);
    expect(l.identidade).toBe(true);
    expect(l.contratoAluguel).toBe(true);
    expect(l.totalDocumentos).toBe(2);
    await aceitarTodosPreRequisitos(org, 'DOC-01');
    await decidirAutorizacaoMudanca(app, await contextoObras(org), pedidoComSaida.id, 'aprovada');
    const fila = await filaAutorizacoesMudanca(app, admin);
    expect(fila.find((p) => p.id === pedidoComSaida.id)?.estado).toBe('aprovada');
  });

  it('proprietário: a aprovação exige contrato de compra e venda, não o de aluguel', async () => {
    const protocolo = await pedidoConfirmado(app, org, { nome: 'Proprietária Mudança', email: 'propmud@teste.invalid', unidade: 'DOC-P', dataPrevista: amanha(), condicao: 'proprietario' });
    const pid = (await bancos.dono.query('SELECT id, email FROM servicos.autorizacoes_mudanca WHERE protocolo = $1', [protocolo])).rows[0];
    await anexarDocumentoMudanca(app, org.id, { protocolo, email: pid.email, tipo: 'documento_identidade', nome: 'rg.pdf', dados: PDF });
    await anexarDocumentoMudanca(app, org.id, { protocolo, email: pid.email, tipo: 'contrato_aluguel', nome: 'aluguel.pdf', dados: PDF });
    // Com aluguel anexado, o proprietário continua sem o contrato exigido: a falta citada é a de compra e venda.
    const erro = await decidirAutorizacaoMudanca(app, await contextoObras(org), pid.id, 'aprovada').catch((e: Error) => e);
    expect(String(erro)).toMatch(/compra e venda/);
    expect(String(erro)).not.toMatch(/aluguel/);
    const l = await checklistMudanca(app, admin, pid.id);
    expect(l.contratoAluguel).toBe(true);
    expect(l.contratoCompraVenda).toBe(false);
  });

  it('sem saída validada, a aprovação é recusada mesmo com documento', async () => {
    await anexarDocumentoMudanca(app, org.id, { protocolo: pedidoSemSaida.protocolo, email: pedidoSemSaida.email, tipo: 'documento_identidade', nome: 'rg.pdf', dados: PDF });
    await expect(decidirAutorizacaoMudanca(app, await contextoObras(org), pedidoSemSaida.id, 'aprovada')).rejects.toThrow('saída anterior validada');
  });

  it('no máximo 5 documentos por pedido', async () => {
    const p = await pedidoConfirmado(app, org, { nome: 'Muitos Docs', email: 'muitos@teste.invalid', unidade: 'LIM-1', dataPrevista: amanha() });
    for (let i = 0; i < 5; i++) {
      await anexarDocumentoMudanca(app, org.id, { protocolo: p, email: 'muitos@teste.invalid', tipo: 'outro', nome: `d${i}.pdf`, dados: PDF });
    }
    await expect(anexarDocumentoMudanca(app, org.id, { protocolo: p, email: 'muitos@teste.invalid', tipo: 'outro', nome: 'extra.pdf', dados: PDF })).rejects.toBeInstanceOf(ErroValidacao);
  });

  it('PDF do protocolo é gerado com o checklist e só para quem decide', async () => {
    const pdf = await protocoloPdfMudanca(app, admin, pedidoComSaida.id);
    expect(pdf.subarray(0, 5).toString('latin1')).toBe('%PDF-');
    const texto = pdf.toString('latin1');
    expect(texto).toContain('Protocolo: ' + pedidoComSaida.protocolo);
    expect(texto).toContain('Saída anterior validada: sim');
    expect(texto.trimEnd().endsWith('%%EOF')).toBe(true);
    await expect(protocoloPdfMudanca(app, residente, pedidoComSaida.id)).rejects.toBeInstanceOf(ErroAutorizacao);
  });

  it('outra organização não vê o checklist', async () => {
    await expect(checklistMudanca(app, { organizacaoId: outra.id, usuarioId: outra.admin.id }, pedidoComSaida.id)).rejects.toThrow('não encontrado');
  });
});
