import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bancos, fecharBancos, novaOrganizacao, novoUsuario } from './apoio.js';
import { comOrganizacao } from '../src/nucleo/db.js';
import { entrarNaFila } from '../src/servicos/food_truck_automacao.js';
import { desistirDaFila, minhasInscricoesFila, situacaoFila } from '../src/servicos/food_truck_fila.js';

const app = bancos.app;
const data = '2031-05-20';

describe('fila de espera do Food Truck: regras de ingresso (fase 1)', () => {
  let org: Awaited<ReturnType<typeof novaOrganizacao>>;

  async function comFicha(prefixo: string, bloqueadoAte: string | null = null) {
    const u = await novoUsuario(prefixo);
    await comOrganizacao(app, org.id, async (c) => {
      await c.query(
        `INSERT INTO servicos.fichas_food_truck (organizacao_id, usuario_id, nome, tipo_comida, descricao, whatsapp, bloqueado_ate)
         VALUES ($1, $2, 'Food Truck sintético', 'salgado', 'Descrição sintética', '11999990000', $3)`,
        [org.id, u.id, bloqueadoAte],
      );
    });
    return u;
  }

  async function lotar(categoria: 'salgado' | 'doce' | 'livre', quantidade: number) {
    for (let i = 0; i < quantidade; i++) {
      const outra = await novoUsuario('lote');
      await comOrganizacao(app, org.id, async (c) => {
        await c.query(
          `INSERT INTO servicos.agendamentos_food_truck (organizacao_id, data, categoria, nome, agendado_por, estado)
           VALUES ($1, $2, $3, 'Lote sintético', $4, 'confirmada')`,
          [org.id, data, categoria, outra.id],
        );
      });
    }
  }

  beforeAll(async () => {
    org = await novaOrganizacao();
  });

  it('exige cadastro enviado', async () => {
    await lotar('livre', 1);
    const semCadastro = await novoUsuario('sem-cadastro');
    await expect(entrarNaFila(app, org.id, { usuarioId: semCadastro.id, data, categoria: 'livre' })).rejects.toThrow('cadastro');
  });

  it('bloqueia quem está com bloqueio por faltas', async () => {
    const bloqueado = await comFicha('bloqueado', '2031-06-30');
    await expect(entrarNaFila(app, org.id, { usuarioId: bloqueado.id, data, categoria: 'livre' })).rejects.toThrow('bloqueado');
  });

  it('não entra na fila enquanto houver vaga na categoria', async () => {
    const p = await comFicha('vaga-aberta');
    await expect(entrarNaFila(app, org.id, { usuarioId: p.id, data, categoria: 'salgado' })).rejects.toThrow('vaga disponível');
  });

  it('gera protocolo e posição, e impede inscrição duplicada na mesma data', async () => {
    await lotar('salgado', 2);
    const a = await comFicha('ordem-a');
    const b = await comFicha('ordem-b');
    const ia = await entrarNaFila(app, org.id, { usuarioId: a.id, data, categoria: 'salgado' });
    const ib = await entrarNaFila(app, org.id, { usuarioId: b.id, data, categoria: 'salgado' });
    expect(ia.protocolo).toMatch(/^FT20310520-[0-9A-F]{6}$/);
    expect(ia.protocolo).not.toBe(ib.protocolo);
    expect(ia.posicao).toBe(1);
    expect(ib.posicao).toBe(2);
    await expect(entrarNaFila(app, org.id, { usuarioId: a.id, data, categoria: 'salgado' })).rejects.toThrow('já está na fila');
  });

  it('não permite entrar na fila com visita agendada na mesma data', async () => {
    const p = await comFicha('com-visita');
    await comOrganizacao(app, org.id, async (c) => {
      await c.query(
        `INSERT INTO servicos.agendamentos_food_truck (organizacao_id, data, categoria, nome, agendado_por)
         VALUES ($1, $2, 'doce', 'Visita sintética', $3)`,
        [org.id, data, p.id],
      );
    });
    await lotar('doce', 1);
    await expect(entrarNaFila(app, org.id, { usuarioId: p.id, data, categoria: 'doce' })).rejects.toThrow('visita agendada');
  });
});

describe('fila de espera do Food Truck: situação e desistência (fase 2)', () => {
  let org: Awaited<ReturnType<typeof novaOrganizacao>>;
  const data = '2031-07-10';

  async function comFicha(prefixo: string) {
    const u = await novoUsuario(prefixo);
    await comOrganizacao(app, org.id, async (c) => {
      await c.query(
        `INSERT INTO servicos.fichas_food_truck (organizacao_id, usuario_id, nome, tipo_comida, descricao, whatsapp)
         VALUES ($1, $2, 'Food Truck sintético', 'doce', 'Descrição sintética', '11999990000')`,
        [org.id, u.id],
      );
    });
    return u;
  }

  beforeAll(async () => {
    org = await novaOrganizacao();
    for (let i = 0; i < 1; i++) {
      const outra = await novoUsuario('lote-doce');
      await comOrganizacao(app, org.id, async (c) => {
        await c.query(
          `INSERT INTO servicos.agendamentos_food_truck (organizacao_id, data, categoria, nome, agendado_por, estado)
           VALUES ($1, $2, 'doce', 'Lote sintético', $3, 'confirmada')`,
          [org.id, data, outra.id],
        );
      });
    }
  });

  it('mostra quantidade aguardando, posição e permite sair da fila', async () => {
    const a = await comFicha('pos-a');
    const b = await comFicha('pos-b');
    const ia = await entrarNaFila(app, org.id, { usuarioId: a.id, data, categoria: 'doce' });
    await entrarNaFila(app, org.id, { usuarioId: b.id, data, categoria: 'doce' });

    const situacaoB = await situacaoFila(app, org.id, b.id, data, 'doce');
    expect(situacaoB.aguardando).toBe(2);
    expect(situacaoB.minha?.posicao).toBe(2);

    const minhas = await minhasInscricoesFila(app, org.id, a.id, '2031-07-01');
    expect(minhas.map((m) => m.posicao)).toEqual([1]);

    await desistirDaFila(app, org.id, ia.id, a.id);
    const depois = await situacaoFila(app, org.id, b.id, data, 'doce');
    expect(depois.aguardando).toBe(1);
    expect(depois.minha?.posicao).toBe(1);
    await expect(desistirDaFila(app, org.id, ia.id, a.id)).rejects.toThrow('Não foi possível sair');
  });

  it('não permite sair da fila de outra pessoa', async () => {
    const dono = await comFicha('dono');
    const outro = await comFicha('outro');
    const id = await entrarNaFila(app, org.id, { usuarioId: dono.id, data, categoria: 'doce' });
    await expect(desistirDaFila(app, org.id, id.id, outro.id)).rejects.toThrow('Não foi possível sair');
  });
});

afterAll(fecharBancos);
