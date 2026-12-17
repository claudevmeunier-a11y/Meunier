import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bancos, fecharBancos, novaOrganizacao, novoUsuario } from './apoio.js';
import { adicionarParticipante } from '../src/identidade/participacoes.js';
import { criarLicenca, definirModulo } from '../src/plataforma/servico.js';
import { ErroAutorizacao, ErroValidacao } from '../src/nucleo/erros.js';
import { abrirOrdem, baixarFotoOrdem, cancelarOrdem, concluirOrdem, iniciarOrdem, listarOrdens, obterOrdem } from '../src/ordens_servico/servico.js';

const app = bancos.app;
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);
const base = { setor: 'manutencao', titulo: 'Trocar lâmpada', descricao: 'Lâmpada queimada.', local: 'Quadra 4', prioridade: 'normal' };
type Ctx = { organizacaoId: string; usuarioId: string };

async function orgPronta() {
  const o = await novaOrganizacao();
  await criarLicenca(bancos.plataforma, { organizacaoId: o.id, tipo: 'especial', modulos: ['portal_morador'], validaDe: '2020-01-01' });
  await definirModulo(bancos.plataforma, o.id, 'portal_morador', true);
  return { organizacaoId: o.id, usuarioId: o.admin.id };
}

describe('ordens de serviço', () => {
  let admin: Ctx, manut: Ctx, seg: Ctx, diretoria: Ctx, morador: Ctx;
  beforeAll(async () => {
    admin = await orgPronta();
    const conta = async (papel: string): Promise<Ctx> => {
      const u = await novoUsuario(`os-${papel}`);
      await adicionarParticipante(app, admin, { email: u.email, papeis: [papel] });
      return { organizacaoId: admin.organizacaoId, usuarioId: u.id };
    };
    manut = await conta('manutencao'); seg = await conta('seguranca'); diretoria = await conta('diretoria'); morador = await conta('morador');
  });
  afterAll(fecharBancos);

  it('valida os campos e as fotos', async () => {
    for (const ruim of [{ setor: 'outro' }, { setor: 'toString' }, { titulo: ' ' }, { local: '' }, { prioridade: 'x' }, { prazo: '2020-01-01' }, { prazo: 'abc' }, { ocorrenciaSentinel: '12a' },
      { fotos: [{ nome: 'a.pdf', dados: Buffer.from('%PDF-1.4 x') }] }, { fotos: Array.from({ length: 4 }, () => ({ nome: 'a', dados: PNG })) }]) {
      await expect(abrirOrdem(app, admin, { ...base, ...ruim })).rejects.toBeInstanceOf(ErroValidacao);
    }
  });

  it('numera em sequência, mesmo com aberturas simultâneas, e recomeça a cada ano', async () => {
    const r = await Promise.all(Array.from({ length: 5 }, () => abrirOrdem(app, admin, base, '2026-12-17')));
    expect(r.map((o) => o.numero).sort()).toEqual([1, 2, 3, 4, 5].map((n) => `OS-2026-000${n}`));
    expect((await abrirOrdem(app, admin, base, '2027-01-02')).numero).toBe('OS-2027-0001');
  });

  it('só a administração abre e cancela', async () => {
    for (const c of [manut, diretoria, morador]) await expect(abrirOrdem(app, c, base)).rejects.toBeInstanceOf(ErroAutorizacao);
    const { id } = await abrirOrdem(app, admin, base);
    for (const c of [manut, diretoria, morador]) await expect(cancelarOrdem(app, c, id, 'x')).rejects.toBeInstanceOf(ErroAutorizacao);
    await expect(cancelarOrdem(app, admin, id, ' ')).rejects.toBeInstanceOf(ErroValidacao);
    await cancelarOrdem(app, admin, id, 'Duplicada');
    expect(await obterOrdem(app, admin, id)).toMatchObject({ estado: 'cancelada', motivoCancelamento: 'Duplicada' });
    await expect(iniciarOrdem(app, manut, id)).rejects.toBeInstanceOf(ErroValidacao);
  });

  it('cada setor vê e executa só as próprias ordens, inclusive fotos', async () => {
    const { id } = await abrirOrdem(app, admin, { ...base, setor: 'seguranca', ocorrenciaSentinel: '#3587', fotos: [{ nome: 'f.png', dados: PNG }] });
    const foto = (await obterOrdem(app, seg, id))!.fotos[0]!.id;
    expect((await baixarFotoOrdem(app, seg, foto))?.dados.equals(PNG)).toBe(true);
    expect(await obterOrdem(app, manut, id)).toBeNull();
    expect(await baixarFotoOrdem(app, manut, foto)).toBeNull();
    await expect(iniciarOrdem(app, manut, id)).rejects.toBeInstanceOf(ErroValidacao);
    expect((await listarOrdens(app, manut, { filtro: 'todas', setor: 'seguranca' })).total).toBe(0);
    expect((await listarOrdens(app, manut, { filtro: 'todas' })).itens.every((o) => o.setor === 'manutencao')).toBe(true);
    await expect(listarOrdens(app, morador)).rejects.toBeInstanceOf(ErroAutorizacao);
  });

  it('a diretoria consulta tudo, sem executar', async () => {
    const { id } = await abrirOrdem(app, admin, base);
    expect((await obterOrdem(app, diretoria, id))?.titulo).toBe(base.titulo);
    await expect(iniciarOrdem(app, diretoria, id)).rejects.toBeInstanceOf(ErroAutorizacao);
  });

  it('segue aberta → em execução → concluída, com histórico', async () => {
    const { id } = await abrirOrdem(app, admin, base);
    const fim = { executadoPor: 'Equipe', servicoRealizado: 'Lâmpada trocada', fotos: [{ nome: 'd.png', dados: PNG }] };
    await expect(concluirOrdem(app, manut, id, fim)).rejects.toBeInstanceOf(ErroValidacao);
    await iniciarOrdem(app, manut, id);
    await expect(concluirOrdem(app, manut, id, { ...fim, servicoRealizado: '' })).rejects.toBeInstanceOf(ErroValidacao);
    await concluirOrdem(app, manut, id, fim);
    const o = (await obterOrdem(app, manut, id))!;
    expect(o).toMatchObject({ estado: 'concluida', executadoPor: 'Equipe' });
    expect(o.movimentos.map((m) => m.acao)).toEqual(['aberta', 'em_execucao', 'concluida']);
    expect(o.fotos.map((f) => f.momento)).toEqual(['execucao']);
    await expect(cancelarOrdem(app, admin, id, 'tarde')).rejects.toBeInstanceOf(ErroValidacao);
    const aud = await bancos.dono.query("SELECT acao FROM auditoria.eventos WHERE alvo_id = $1 ORDER BY id", [id]);
    expect(aud.rows.map((r) => r.acao)).toEqual(['ordem_servico_aberta', 'ordem_servico_em_execucao', 'ordem_servico_concluida']);
  });

  it('isola organizações e não permite apagar nem alterar o histórico', async () => {
    const { id } = await abrirOrdem(app, admin, base);
    const outra = await orgPronta();
    expect(await obterOrdem(app, outra, id)).toBeNull();
    await expect(cancelarOrdem(app, outra, id, 'x')).rejects.toBeInstanceOf(ErroValidacao);
    expect((await listarOrdens(app, outra, { filtro: 'todas' })).total).toBe(0);
    await expect(app.query('DELETE FROM servicos.ordens_servico')).rejects.toThrow(/permission denied/);
    await expect(app.query("UPDATE servicos.ordens_servico_movimentos SET detalhe = 'x'")).rejects.toThrow(/permission denied/);
  });

  it('a lista em aberto traz as urgentes primeiro', async () => {
    const { id } = await abrirOrdem(app, admin, { ...base, prioridade: 'urgente' });
    expect((await listarOrdens(app, admin)).itens[0]!.id).toBe(id);
  });
});
