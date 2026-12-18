import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bancos, fecharBancos, novaOrganizacao, novoUsuario } from './apoio.js';
import { adicionarParticipante } from '../src/identidade/participacoes.js';
import { criarLicenca, definirModulo } from '../src/plataforma/servico.js';
import { criarUnidade, vincularPessoa } from '../src/cadastro/servico.js';
import { ErroAutorizacao, ErroValidacao } from '../src/nucleo/erros.js';
import {
  baixarAnexoOcorrencia, contagemDetalhadaOcorrencias, contagemMensalOcorrencias, contagemOcorrencias, filaOcorrencias, meusPedidos, registrarOcorrencia, responderOcorrencia,
} from '../src/ocorrencias/servico.js';

const app = bancos.app;
const PDF = Buffer.concat([Buffer.from('%PDF-1.4\n'), Buffer.from('anexo sintetico')]);
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);
const base = { tipo: 'reclamacao', categoria: 'iluminacao', titulo: 'Poste apagado', descricao: 'Poste da alameda 3 sem luz há dias.' };

describe('serviços online do morador', () => {
  let org: Awaited<ReturnType<typeof novaOrganizacao>>;
  let admin: { organizacaoId: string; usuarioId: string };
  let morador: { organizacaoId: string; usuarioId: string };
  let outro: { organizacaoId: string; usuarioId: string };
  let pedidoId: string;

  beforeAll(async () => {
    org = await novaOrganizacao();
    await criarLicenca(bancos.plataforma, { organizacaoId: org.id, tipo: 'especial', modulos: ['portal_morador', 'cadastro_basico'], validaDe: '2020-01-01' });
    await definirModulo(bancos.plataforma, org.id, 'portal_morador', true);
    await definirModulo(bancos.plataforma, org.id, 'cadastro_basico', true);
    admin = { organizacaoId: org.id, usuarioId: org.admin.id };
    const m = await novoUsuario('oc-morador');
    await adicionarParticipante(app, admin, { email: m.email, papeis: ['morador'] });
    morador = { organizacaoId: org.id, usuarioId: m.id };
    const o = await novoUsuario('oc-outro');
    await adicionarParticipante(app, admin, { email: o.email, papeis: ['morador'] });
    outro = { organizacaoId: org.id, usuarioId: o.id };
    // Só o responsável da unidade abre reclamações, sugestões e pedidos de serviço.
    const unidadeOc = await criarUnidade(app, admin, { identificador: 'OC-1', tipo: 'lote' });
    await vincularPessoa(app, admin, { unidadeId: unidadeOc, email: m.email, tipo: 'morador', responsavel: true });
  });

  afterAll(async () => {
    await fecharBancos();
  });

  it('recusa tipo, assunto fora da lista e anexo inválido', async () => {
    await expect(registrarOcorrencia(app, outro, base)).rejects.toBeInstanceOf(ErroAutorizacao);
    await expect(registrarOcorrencia(app, morador, { ...base, tipo: 'outro' })).rejects.toBeInstanceOf(ErroValidacao);
    await expect(registrarOcorrencia(app, morador, { ...base, categoria: 'livre' })).rejects.toBeInstanceOf(ErroValidacao);
    await expect(registrarOcorrencia(app, morador, { ...base, anexo: { nome: 'x.html', dados: Buffer.from('<x>') } })).rejects.toBeInstanceOf(ErroValidacao);
  });

  it('registra com protocolo, aceita foto e PDF', async () => {
    const r = await registrarOcorrencia(app, morador, { ...base, anexo: { nome: 'poste.png', dados: PNG } });
    expect(r.protocolo).toMatch(/^OC-\d{8}-[A-Z0-9]{6}$/);
    pedidoId = r.id;
    await registrarOcorrencia(app, morador, { ...base, tipo: 'elogio', categoria: 'limpeza', titulo: 'Bom trabalho', anexo: { nome: 'a.pdf', dados: PDF } });
  });

  it('morador vê só os próprios pedidos e baixa o próprio anexo', async () => {
    expect((await meusPedidos(app, morador)).length).toBe(2);
    expect((await meusPedidos(app, outro)).length).toBe(0);
    expect((await baixarAnexoOcorrencia(app, morador, pedidoId))?.dados.equals(PNG)).toBe(true);
    await expect(baixarAnexoOcorrencia(app, outro, pedidoId)).rejects.toBeInstanceOf(ErroAutorizacao);
  });

  it('painel de contagem soma por tipo', async () => {
    const c = await contagemOcorrencias(app, outro);
    expect(c.reclamacao).toBe(1);
    expect(c.elogio).toBe(1);
    expect(c.sugestao).toBe(0);
  });

  it('contagem mensal traz 12 meses e soma os pedidos do mês atual', async () => {
    const mensal = await contagemMensalOcorrencias(app, outro);
    expect(mensal).toHaveLength(12);
    const atual = mensal[mensal.length - 1];
    expect(atual.reclamacao + atual.elogio).toBe(2);
  });

  it('contagem detalhada traz mês, tipo e assunto dos pedidos', async () => {
    const linhas = await contagemDetalhadaOcorrencias(app, outro);
    const soma = linhas.reduce((t, l) => t + l.n, 0);
    expect(soma).toBe(2);
    expect(linhas.some((l) => l.tipo === 'reclamacao' && l.categoria === 'iluminacao')).toBe(true);
  });

  it('só a administração vê a fila e responde', async () => {
    await expect(filaOcorrencias(app, morador)).rejects.toBeInstanceOf(ErroAutorizacao);
    await expect(responderOcorrencia(app, morador, pedidoId, 'x')).rejects.toBeInstanceOf(ErroAutorizacao);
    const fila = await filaOcorrencias(app, admin);
    expect(fila.length).toBe(2);
    await responderOcorrencia(app, admin, pedidoId, 'Equipe enviada.');
    const meu = (await meusPedidos(app, morador)).find((p) => p.id === pedidoId);
    expect(meu?.estado).toBe('respondido');
    expect(meu?.resposta).toBe('Equipe enviada.');
  });

  it('aparece na lista única de Ocorrências, com a unidade, e sai das abertas depois de respondida', async () => {
    const { listarSolicitacoes } = await import('../src/painel/solicitacoes.js');
    const r = await registrarOcorrencia(app, morador, { tipo: 'sugestao', categoria: 'limpeza', titulo: 'Lixeiras', descricao: 'Mais lixeiras na praça.' });
    const hoje = new Date().toISOString().slice(0, 10);
    const abertas = await listarSolicitacoes(app, admin, { tipo: 'sugestao' }, hoje);
    const linha = abertas.itens.find((i) => i.id === r.id);
    expect(linha?.unidade).toBe('OC-1');
    expect(linha?.situacao).toBe('nova');
    await responderOcorrencia(app, admin, r.id, 'Vamos instalar.');
    const decididas = await listarSolicitacoes(app, admin, { filtro: 'decididas', tipo: 'sugestao' }, hoje);
    expect(decididas.itens.find((i) => i.id === r.id)?.situacao).toBe('respondida');
  });
});
