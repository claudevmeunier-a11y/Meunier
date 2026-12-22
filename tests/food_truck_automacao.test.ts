import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { bancos, fecharBancos, novaOrganizacao, novoUsuario } from './apoio.js';
import { comOrganizacao } from '../src/nucleo/db.js';
import {
  aceitarConvocacao,
  cancelarVisita,
  confirmarVisita,
  entrarNaFila,
  processarPrazos,
  type Aviso,
} from '../src/servicos/food_truck_automacao.js';

const app = bancos.app;
// 2030-03-10 em Brasília. UTC = hora local + 3.
const dia = (hora: number, min = 0) => new Date(Date.UTC(2030, 2, 10, hora + 3, min));

describe('automação do Food Truck', () => {
  let org: Awaited<ReturnType<typeof novaOrganizacao>>;
  let truck1: { id: string };
  let truck2: { id: string };
  let truck3: { id: string };
  const data = '2030-03-10';

  async function criarVisita(usuarioId: string, nome: string, categoria = 'salgado') {
    return comOrganizacao(app, org.id, async (c) => {
      const r = await c.query(
        `INSERT INTO servicos.agendamentos_food_truck (organizacao_id, data, categoria, nome, agendado_por)
         VALUES ($1, $2, $3, $4, $5) RETURNING id`,
        [org.id, data, categoria, nome, usuarioId],
      );
      return r.rows[0].id as string;
    });
  }

  async function estadoVisita(id: string) {
    return comOrganizacao(app, org.id, async (c) => {
      const r = await c.query(`SELECT estado, lembrete_enviado_em FROM servicos.agendamentos_food_truck WHERE id = $1`, [id]);
      return r.rows[0];
    });
  }

  async function estadoFila(id: string) {
    return comOrganizacao(app, org.id, async (c) => {
      const r = await c.query(`SELECT estado FROM servicos.fila_espera_food_truck WHERE id = $1`, [id]);
      return r.rows[0].estado as string;
    });
  }

  /** Pessoa com cadastro enviado, apta a entrar na fila. */
  async function pessoaComFicha(prefixo: string) {
    const u = await novoUsuario(prefixo);
    await comOrganizacao(app, org.id, async (c) => {
      await c.query(
        `INSERT INTO servicos.fichas_food_truck (organizacao_id, usuario_id, situacao_cadastro, nome, tipo_comida, descricao, whatsapp)
         VALUES ($1, $2, 'aprovado', 'Food Truck sintético', 'salgado', 'Descrição sintética', '11999990000')`,
        [org.id, u.id],
      );
    });
    return u;
  }

  /** Lota a categoria com visitas confirmadas de pessoas sem relação com os testes. */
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

  beforeEach(async () => {
    org = await novaOrganizacao();
    truck1 = await novoUsuario('auto1');
    truck2 = await novoUsuario('auto2');
    truck3 = await novoUsuario('auto3');
    await lotar('salgado', 2);
    await lotar('doce', 1);
    await lotar('livre', 1);
  });

  afterAll(fecharBancos);

  it('lembra a visita do dia uma única vez a partir das 10h', async () => {
    const id = await criarVisita(truck1.id, 'Lembrete');
    const envios: Aviso[] = [];
    const enviar = async (a: Aviso) => { envios.push(a); };

    const antes = await processarPrazos(app, org.id, dia(9, 59), enviar);
    expect(antes.lembretes).toBe(0);

    const primeiro = await processarPrazos(app, org.id, dia(10), enviar);
    expect(primeiro.lembretes).toBe(1);
    const segundo = await processarPrazos(app, org.id, dia(11), enviar);
    expect(segundo.lembretes).toBe(0);
    expect(envios.filter((e) => e.assunto.includes('Confirme')).length).toBe(1);
    expect((await estadoVisita(id)).estado).toBe('agendada');
  });

  it('visita confirmada não é liberada às 16h', async () => {
    const id = await criarVisita(truck2.id, 'Confirmada');
    await confirmarVisita(app, org.id, id, truck2.id, dia(12));
    await processarPrazos(app, org.id, dia(16, 1), async () => {});
    expect((await estadoVisita(id)).estado).toBe('confirmada');
  });

  it('às 16h a visita não confirmada vira falta e a fila NÃO é chamada (só cancelamento chama)', async () => {
    // Visita de outro tipo na mesma data não deve ser afetada.
    const naoConfirmada = await criarVisita(truck1.id, 'Sem confirmar', 'doce');
    const p3 = await pessoaComFicha('fila3');
    const filaA = (await entrarNaFila(app, org.id, { usuarioId: p3.id, data, categoria: 'doce' })).id;
    const envios: Aviso[] = [];
    const r = await processarPrazos(app, org.id, dia(16), async (a) => { envios.push(a); });

    expect(r.liberadas).toBe(1);
    expect((await estadoVisita(naoConfirmada)).estado).toBe('falta');
    expect(await estadoFila(filaA)).toBe('aguardando');
    expect(envios.some((e) => e.assunto.includes('Vaga aberta'))).toBe(false);
    // Tira a inscrição da frente para não interferir nos próximos casos da fila de doce.
    await comOrganizacao(app, org.id, (c) => c.query(`UPDATE servicos.fila_espera_food_truck SET estado = 'expirada' WHERE organizacao_id = $1 AND id = $2`, [org.id, filaA]));
  });

  it('convocação sem resposta em 1 hora passa para a próxima pessoa', async () => {
    // Fila de salgado: truck2 primeiro, depois truck3.
    const p2 = await pessoaComFicha('fila2');
    const p3 = await pessoaComFicha('fila3');
    const f1 = (await entrarNaFila(app, org.id, { usuarioId: p2.id, data, categoria: 'salgado' })).id;
    const f2 = (await entrarNaFila(app, org.id, { usuarioId: p3.id, data, categoria: 'salgado' })).id;
    // Substitui uma visita do lote para que o cancelamento realmente abra vaga.
    await comOrganizacao(app, org.id, c => c.query(`UPDATE servicos.agendamentos_food_truck SET estado = 'cancelada' WHERE id = (SELECT id FROM servicos.agendamentos_food_truck WHERE organizacao_id = $1 AND categoria = 'salgado' AND nome = 'Lote sintético' LIMIT 1)`, [org.id]));
    const visita = await criarVisita(truck1.id, 'Para cancelar');
    await cancelarVisita(app, org.id, visita, truck1.id, dia(12), async () => {});
    expect(await estadoFila(f1)).toBe('convocada');
    expect(await estadoFila(f2)).toBe('aguardando');

    await processarPrazos(app, org.id, dia(17, 11), async () => {}); // passou de 1h
    expect(await estadoFila(f1)).toBe('expirada');
    expect(await estadoFila(f2)).toBe('convocada');
  });

  it('cancelamento pela própria pessoa libera a vaga e convoca o próximo', async () => {
    const p = await pessoaComFicha('filaL');
    const f = (await entrarNaFila(app, org.id, { usuarioId: p.id, data, categoria: 'livre' })).id;
    await comOrganizacao(app, org.id, c => c.query(`UPDATE servicos.agendamentos_food_truck SET estado = 'cancelada' WHERE organizacao_id = $1 AND categoria = 'livre' AND nome = 'Lote sintético'`, [org.id]));
    const visita = await criarVisita(truck2.id, 'Livre', 'livre');
    await cancelarVisita(app, org.id, visita, truck2.id, dia(12), async () => {});
    expect((await estadoVisita(visita)).estado).toBe('cancelada');
    expect(await estadoFila(f)).toBe('convocada');
  });

  it('excesso legado: só convoca após o segundo cancelamento abrir uma vaga de salgado', async () => {
    const p = await pessoaComFicha('filaExcesso');
    const f = (await entrarNaFila(app, org.id, { usuarioId: p.id, data, categoria: 'salgado' })).id;
    const extra = await criarVisita(truck1.id, 'Legado');
    await cancelarVisita(app, org.id, extra, truck1.id, dia(12), async () => {});
    expect(await estadoFila(f)).toBe('aguardando');
    const lote = await comOrganizacao(app, org.id, async c => (await c.query(
      `SELECT id, agendado_por FROM servicos.agendamentos_food_truck WHERE organizacao_id = $1 AND categoria = 'salgado' AND nome = 'Lote sintético' AND estado = 'confirmada' LIMIT 1`, [org.id]
    )).rows[0]);
    await cancelarVisita(app, org.id, lote.id, lote.agendado_por, dia(12), async () => {});
    expect(await estadoFila(f)).toBe('convocada');
  });

  it('só a própria pessoa pode cancelar ou confirmar', async () => {
    const id = await criarVisita(truck1.id, 'Alheia');
    await expect(confirmarVisita(app, org.id, id, truck2.id, dia(12))).rejects.toThrow('confirmada');
    await expect(cancelarVisita(app, org.id, id, truck2.id, dia(12), async () => {})).rejects.toThrow('cancelada');
  });

  it('aceitação só vale dentro do prazo e para quem foi convocado', async () => {
    const p = await pessoaComFicha('filaD');
    const f = (await entrarNaFila(app, org.id, { usuarioId: p.id, data, categoria: 'doce' })).id;
    // Libera a vaga de doce ocupada pelo lote antes de criar a visita que será cancelada.
    await comOrganizacao(app, org.id, async (c) => {
      await c.query(`UPDATE servicos.agendamentos_food_truck SET estado = 'cancelada' WHERE organizacao_id = $1 AND data = $2 AND categoria = 'doce' AND nome = 'Lote sintético'`, [org.id, data]);
    });
    const visita = await criarVisita(truck3.id, 'Doce cancelada', 'doce');
    await cancelarVisita(app, org.id, visita, truck3.id, dia(12), async () => {});
    expect(await estadoFila(f)).toBe('convocada');
    await expect(aceitarConvocacao(app, org.id, f, truck2.id, dia(12, 10))).rejects.toThrow('disponível');
    const ok = await aceitarConvocacao(app, org.id, f, p.id, dia(12, 10));
    expect(ok).toMatchObject({ data, categoria: 'doce' });
    expect(await estadoFila(f)).toBe('aceita');
  });
});
