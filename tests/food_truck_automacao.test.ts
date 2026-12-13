import { afterAll, beforeAll, describe, expect, it } from 'vitest';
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

  beforeAll(async () => {
    org = await novaOrganizacao();
    truck1 = await novoUsuario('auto1');
    truck2 = await novoUsuario('auto2');
    truck3 = await novoUsuario('auto3');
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

  it('às 16h libera visita não confirmada e convoca a fila do mesmo tipo', async () => {
    // Visita de outro tipo na mesma data não deve ser afetada.
    const naoConfirmada = await criarVisita(truck1.id, 'Sem confirmar', 'doce');
    const filaA = await entrarNaFila(app, org.id, { usuarioId: truck3.id, data, categoria: 'doce' });
    const envios: Aviso[] = [];
    const r = await processarPrazos(app, org.id, dia(16), async (a) => { envios.push(a); });

    expect(r.liberadas).toBe(1);
    expect((await estadoVisita(naoConfirmada)).estado).toBe('liberada');
    expect(await estadoFila(filaA)).toBe('convocada');
    expect(envios.some((e) => e.para && e.assunto.includes('Vaga aberta'))).toBe(true);
  });

  it('convocação sem resposta em 1 hora passa para a próxima pessoa', async () => {
    // Fila de salgado: truck2 primeiro, depois truck3.
    const f1 = await entrarNaFila(app, org.id, { usuarioId: truck2.id, data, categoria: 'salgado' });
    const f2 = await entrarNaFila(app, org.id, { usuarioId: truck3.id, data, categoria: 'salgado' });
    await processarPrazos(app, org.id, dia(16, 5), async () => {}); // convoca truck2 (libera nada, mas fila salgado já existe)
    // Garante convocação de f1 mesmo sem visita liberada: convoca via cancelamento.
    const visita = await criarVisita(truck1.id, 'Para cancelar');
    await cancelarVisita(app, org.id, visita, truck1.id, dia(16, 10), async () => {});
    expect(await estadoFila(f1)).toBe('convocada');
    expect(await estadoFila(f2)).toBe('aguardando');

    await processarPrazos(app, org.id, dia(17, 11), async () => {}); // passou de 1h
    expect(await estadoFila(f1)).toBe('expirada');
    expect(await estadoFila(f2)).toBe('convocada');
  });

  it('cancelamento pela própria pessoa libera a vaga e convoca o próximo', async () => {
    const f = await entrarNaFila(app, org.id, { usuarioId: truck3.id, data, categoria: 'livre' });
    const visita = await criarVisita(truck2.id, 'Livre', 'livre');
    await cancelarVisita(app, org.id, visita, truck2.id, dia(12), async () => {});
    expect((await estadoVisita(visita)).estado).toBe('cancelada');
    expect(await estadoFila(f)).toBe('convocada');
  });

  it('só a própria pessoa pode cancelar ou confirmar', async () => {
    const id = await criarVisita(truck1.id, 'Alheia');
    await expect(confirmarVisita(app, org.id, id, truck2.id, dia(12))).rejects.toThrow('confirmada');
    await expect(cancelarVisita(app, org.id, id, truck2.id, dia(12), async () => {})).rejects.toThrow('cancelada');
  });

  it('aceitação só vale dentro do prazo e para quem foi convocado', async () => {
    const f = await entrarNaFila(app, org.id, { usuarioId: truck1.id, data, categoria: 'doce' });
    const visita = await criarVisita(truck3.id, 'Doce cancelada', 'doce');
    await cancelarVisita(app, org.id, visita, truck3.id, dia(12), async () => {});
    expect(await estadoFila(f)).toBe('convocada');
    await expect(aceitarConvocacao(app, org.id, f, truck2.id, dia(12, 10))).rejects.toThrow('disponível');
    const ok = await aceitarConvocacao(app, org.id, f, truck1.id, dia(12, 10));
    expect(ok).toEqual({ data, categoria: 'doce' });
    expect(await estadoFila(f)).toBe('aceita');
  });
});
