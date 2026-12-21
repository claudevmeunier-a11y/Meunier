import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bancos, fecharBancos, novaOrganizacao, novoUsuario } from './apoio.js';
import { comOrganizacao } from '../src/nucleo/db.js';
import { entrarNaFila, cancelarVisita, encerrarFilaAdmin, cancelarInscricaoAdmin } from '../src/servicos/food_truck_automacao.js';
import { painelFilaAdmin, salvarConfigFilaAdmin } from '../src/servicos/food_truck_fila_admin.js';
import { adicionarParticipante } from '../src/identidade/participacoes.js';
import { criarLicenca, definirModulo } from '../src/plataforma/servico.js';

const app = bancos.app;
const as10 = (dia: number, minutos = 0) => new Date(Date.UTC(2031, 8, dia, 13, minutos));
const CONFIG_BASE = { ativa: true, maxPorFila: null, prazoMinutos: 60, antecedenciaHoras: 0, horarioLimite: null, canalEmail: true };

describe('fila de espera do Food Truck: administração (fase 4)', () => {
  let org: Awaited<ReturnType<typeof novaOrganizacao>>;
  let admin: { id: string };

  async function comFicha(prefixo: string) {
    const u = await novoUsuario(prefixo);
    await comOrganizacao(app, org.id, async (c) => {
      await c.query(
        `INSERT INTO servicos.fichas_food_truck (organizacao_id, usuario_id, situacao_cadastro, nome, tipo_comida, descricao, whatsapp)
         VALUES ($1, $2, 'aprovado', 'Food Truck sintético', 'doce', 'Descrição sintética', '11999990000')`,
        [org.id, u.id],
      );
    });
    return u;
  }

  async function ocupar(data: string) {
    const dono = await novoUsuario('ocupa-adm');
    const id = await comOrganizacao(app, org.id, async (c) => {
      const r = await c.query(
        `INSERT INTO servicos.agendamentos_food_truck (organizacao_id, data, categoria, nome, agendado_por, estado)
         VALUES ($1, $2, 'doce', 'Ocupa sintético', $3, 'confirmada') RETURNING id`,
        [org.id, data, dono.id],
      );
      return r.rows[0].id as string;
    });
    return { id, dono };
  }

  async function estadoFila(id: string) {
    return comOrganizacao(app, org.id, async (c) => {
      const r = await c.query(`SELECT estado FROM servicos.fila_espera_food_truck WHERE id = $1`, [id]);
      return r.rows[0].estado as string;
    });
  }

  beforeAll(async () => {
    org = await novaOrganizacao();
    await criarLicenca(bancos.plataforma, { organizacaoId: org.id, tipo: 'especial', modulos: ['portal_morador'], validaDe: '2020-01-01' });
    await definirModulo(bancos.plataforma, org.id, 'portal_morador', true);
    const gestor = await novoUsuario('gestor-fila');
    await adicionarParticipante(app, { organizacaoId: org.id, usuarioId: org.admin.id }, { email: gestor.email, papeis: ['administrador'] });
    admin = gestor;
  });
  afterAll(fecharBancos);

  it('valida a parametrização e aplica a configuração salva', async () => {
    await expect(salvarConfigFilaAdmin(app, { organizacaoId: org.id, usuarioId: admin.id }, { ...CONFIG_BASE, prazoMinutos: 5 })).rejects.toThrow('Prazo');
    await salvarConfigFilaAdmin(app, { organizacaoId: org.id, usuarioId: admin.id }, { ...CONFIG_BASE, prazoMinutos: 30 });
    const painel = await painelFilaAdmin(app, { organizacaoId: org.id, usuarioId: admin.id }, '2031-01-01');
    expect(painel.config.prazoMinutos).toBe(30);
  });

  it('fila desativada não recebe novas inscrições', async () => {
    const p = await comFicha('desativada');
    await salvarConfigFilaAdmin(app, { organizacaoId: org.id, usuarioId: admin.id }, { ...CONFIG_BASE, ativa: false, prazoMinutos: 30 });
    await ocupar('2031-09-01');
    await expect(entrarNaFila(app, org.id, { usuarioId: p.id, data: '2031-09-01', categoria: 'doce' })).rejects.toThrow('desativada');
    await salvarConfigFilaAdmin(app, { organizacaoId: org.id, usuarioId: admin.id }, { ...CONFIG_BASE, prazoMinutos: 30 });
  });

  it('limite por fila impede inscrições acima do máximo', async () => {
    await salvarConfigFilaAdmin(app, { organizacaoId: org.id, usuarioId: admin.id }, { ...CONFIG_BASE, maxPorFila: 1, prazoMinutos: 30 });
    const a = await comFicha('limite-a');
    const b = await comFicha('limite-b');
    await ocupar('2031-09-02');
    await entrarNaFila(app, org.id, { usuarioId: a.id, data: '2031-09-02', categoria: 'doce' });
    await expect(entrarNaFila(app, org.id, { usuarioId: b.id, data: '2031-09-02', categoria: 'doce' })).rejects.toThrow('máximo');
    await salvarConfigFilaAdmin(app, { organizacaoId: org.id, usuarioId: admin.id }, { ...CONFIG_BASE, prazoMinutos: 30 });
  });

  it('cancelamento administrativo de convocada passa a vaga ao próximo e fica na trilha', async () => {
    const data = '2031-09-03';
    const ocupacao = await ocupar(data);
    const p1 = await comFicha('adm-1');
    const p2 = await comFicha('adm-2');
    const f1 = await entrarNaFila(app, org.id, { usuarioId: p1.id, data, categoria: 'doce' });
    const f2 = await entrarNaFila(app, org.id, { usuarioId: p2.id, data, categoria: 'doce' });
    await cancelarVisita(app, org.id, ocupacao.id, ocupacao.dono.id, as10(1), async () => {});
    expect(await estadoFila(f1.id)).toBe('convocada');
    await expect(cancelarInscricaoAdmin(app, { organizacaoId: org.id, usuarioId: admin.id }, { filaId: f1.id, justificativa: 'curto' }, async () => {})).rejects.toThrow('justificativa');
    await cancelarInscricaoAdmin(app, { organizacaoId: org.id, usuarioId: admin.id }, { filaId: f1.id, justificativa: 'Fornecedor pediu para sair' }, async () => {}, as10(1, 5));
    expect(await estadoFila(f1.id)).toBe('cancelada_admin');
    expect(await estadoFila(f2.id)).toBe('convocada');
    const painel = await painelFilaAdmin(app, { organizacaoId: org.id, usuarioId: admin.id }, '2031-01-01');
    expect(painel.historico.some((h) => h.tipo === 'cancelada_admin' && h.detalhe === 'Fornecedor pediu para sair')).toBe(true);
    // Central (fase 3): nome fantasia, ingresso e convocações da inscrição ativa.
    const ativa = painel.inscricoes.find((i) => i.id === f2.id);
    expect(ativa).toMatchObject({ nome: 'Food Truck sintético', estado: 'convocada', convocacoes: 1 });
    expect(ativa?.ingresso).toMatch(/^\d{2}\/\d{2}\/\d{4} \d{2}:\d{2}$/);
  });

  it('encerramento de fila exige justificativa e registra a quantidade encerrada', async () => {
    const data = '2031-09-04';
    await ocupar(data);
    const p = await comFicha('enc');
    const f = await entrarNaFila(app, org.id, { usuarioId: p.id, data, categoria: 'doce' });
    await expect(encerrarFilaAdmin(app, { organizacaoId: org.id, usuarioId: admin.id }, { data, categoria: 'doce', justificativa: 'x' })).rejects.toThrow('justificativa');
    const quantidade = await encerrarFilaAdmin(app, { organizacaoId: org.id, usuarioId: admin.id }, { data, categoria: 'doce', justificativa: 'Evento cancelado pela associação' });
    expect(quantidade).toBe(1);
    expect(await estadoFila(f.id)).toBe('encerrada');
  });

  it('filtra a fila pelo mês da data pretendida sem mudar a posição ou o estado', async () => {
    const ctx = { organizacaoId: org.id, usuarioId: admin.id };
    const data = '2031-10-05';
    await ocupar(data);
    const p1 = await comFicha('mes-outubro-1');
    const p2 = await comFicha('mes-outubro-2');
    const f1 = await entrarNaFila(app, org.id, { usuarioId: p1.id, data, categoria: 'doce' });
    const f2 = await entrarNaFila(app, org.id, { usuarioId: p2.id, data, categoria: 'doce' });
    const mensal = await painelFilaAdmin(app, ctx, '2031-10-20', '2031-10');
    expect(mensal.inscricoes.map((i) => [i.id, i.posicao])).toEqual([[f1.id, 1], [f2.id, 2]]);
    expect(mensal.resumos.every((r) => r.data.startsWith('2031-10-'))).toBe(true);
    expect(mensal.historico.every((r) => r.data.startsWith('2031-10-'))).toBe(true);
    const futuro = await painelFilaAdmin(app, ctx, '2031-10-20');
    expect(futuro.inscricoes.some((i) => i.id === f1.id)).toBe(false);
    expect(await estadoFila(f1.id)).toBe('aguardando');
  });

  it('usuário sem permissão não acessa o painel nem encerra filas', async () => {
    const comum = await novoUsuario('comum-adm');
    await expect(painelFilaAdmin(app, { organizacaoId: org.id, usuarioId: comum.id }, '2031-01-01')).rejects.toThrow();
    await expect(encerrarFilaAdmin(app, { organizacaoId: org.id, usuarioId: comum.id }, { data: '2031-09-04', categoria: 'doce', justificativa: 'Motivo suficiente aqui' })).rejects.toThrow();
  });
});
