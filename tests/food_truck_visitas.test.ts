import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bancos, fecharBancos, novaOrganizacao, novoUsuario } from './apoio.js';
import { comOrganizacao } from '../src/nucleo/db.js';
import { adicionarParticipante } from '../src/identidade/participacoes.js';
import { criarLicenca, definirModulo } from '../src/plataforma/servico.js';
import { listarVisitasAdmin, visitasMensaisFornecedor } from '../src/servicos/food_truck_visitas.js';

const app = bancos.app;
const HOJE = '2034-06-20';

describe('central de Food Trucks (fase 4): comparecimento e histórico', () => {
  let org: Awaited<ReturnType<typeof novaOrganizacao>>;
  let gestor: { id: string };
  let morador: { id: string };
  let fornecedor: { id: string };

  beforeAll(async () => {
    org = await novaOrganizacao();
    await criarLicenca(bancos.plataforma, { organizacaoId: org.id, tipo: 'especial', modulos: ['portal_morador'], validaDe: '2020-01-01' });
    await definirModulo(bancos.plataforma, org.id, 'portal_morador', true);
    const g = await novoUsuario('gestor-visitas');
    await adicionarParticipante(app, { organizacaoId: org.id, usuarioId: org.admin.id }, { email: g.email, papeis: ['administrador'] });
    gestor = g;
    const m = await novoUsuario('morador-visitas');
    await adicionarParticipante(app, { organizacaoId: org.id, usuarioId: org.admin.id }, { email: m.email, papeis: ['morador'] });
    morador = m;
    const ft = await novoUsuario('ft-visitas');
    fornecedor = ft;
    await adicionarParticipante(app, { organizacaoId: org.id, usuarioId: org.admin.id }, { email: ft.email, papeis: ['food_truck'] });
    const linhas: [string, string, string, string][] = [
      ['2034-06-25', 'agendada', 'salgado', 'Truck Agendado'],
      ['2034-06-24', 'confirmada', 'doce', 'Doce Futuro'],
      ['2034-06-20', 'confirmada', 'salgado', 'Truck Hoje'],
      ['2034-06-10', 'confirmada', 'livre', 'Livre Recente'],
      ['2034-05-01', 'confirmada', 'salgado', 'Truck Antigo'],
      ['2034-06-05', 'falta', 'salgado', 'Truck Faltou'],
      ['2034-06-06', 'cancelada', 'doce', 'Doce Cancelado'],
      ['2034-06-07', 'liberada', 'doce', 'Doce Liberado'],
    ];
    await comOrganizacao(app, org.id, async (c) => {
      for (const [data, estado, categoria, nome] of linhas) {
        await c.query(
          `INSERT INTO servicos.agendamentos_food_truck (organizacao_id, data, categoria, nome, agendado_por, estado) VALUES ($1, $2, $3, $4, $5, $6)`,
          [org.id, data, categoria, nome, ft.id, estado],
        );
      }
    });
  });
  afterAll(fecharBancos);

  it('classifica as visitas sem transformar data passada em falta', async () => {
    const ctx = { organizacaoId: org.id, usuarioId: gestor.id };
    const { contagem } = await listarVisitasAdmin(app, ctx, HOJE);
    expect(contagem).toEqual({ agendada: 1, confirmada: 1, aguardando: 2, realizada: 1, falta: 1, cancelada: 2 });
    const aguardando = await listarVisitasAdmin(app, ctx, HOJE, { situacao: 'aguardando' });
    expect(aguardando.itens.map((v) => v.nome)).toEqual(['Truck Hoje', 'Livre Recente']);
    expect((await listarVisitasAdmin(app, ctx, HOJE, { situacao: 'realizada' })).itens.map((v) => v.estado)).toEqual(['confirmada']);
  });

  it('agrupa apenas as visitas realizadas da própria conta por mês e ano', async () => {
    expect(await visitasMensaisFornecedor(app, { organizacaoId: org.id, usuarioId: fornecedor.id }, HOJE)).toEqual([{ ano: 2034, mes: 5, total: 1 }]);
    await expect(visitasMensaisFornecedor(app, { organizacaoId: org.id, usuarioId: morador.id }, HOJE)).rejects.toThrow();
  });

  it('filtra por período, fornecedor e categoria', async () => {
    const ctx = { organizacaoId: org.id, usuarioId: gestor.id };
    expect((await listarVisitasAdmin(app, ctx, HOJE, { de: '2034-06-05', ate: '2034-06-07' })).itens.map((v) => v.nome)).toEqual(['Doce Liberado', 'Doce Cancelado', 'Truck Faltou']);
    expect((await listarVisitasAdmin(app, ctx, HOJE, { busca: 'doce' })).itens).toHaveLength(3);
    expect((await listarVisitasAdmin(app, ctx, HOJE, { categoria: 'livre' })).itens.map((v) => v.nome)).toEqual(['Livre Recente']);
    expect((await listarVisitasAdmin(app, ctx, HOJE, { de: 'x', busca: '_' })).itens).toEqual([]);
  });

  it('filtra estado original da reserva no mês sem confundir com comparecimento', async () => {
    const ctx = { organizacaoId: org.id, usuarioId: gestor.id };
    const periodo = { de: '2034-06-01', ate: '2034-06-30' };
    const confirmadas = await listarVisitasAdmin(app, ctx, HOJE, { ...periodo, reserva: 'confirmada' });
    expect(confirmadas.itens.map((v) => v.nome)).toEqual(['Doce Futuro', 'Truck Hoje', 'Livre Recente']);
    expect(confirmadas.itens.every((v) => v.estado === 'confirmada')).toBe(true);
    const pendentes = await listarVisitasAdmin(app, ctx, HOJE, { ...periodo, reserva: 'agendada' });
    expect(pendentes.itens.map((v) => v.nome)).toEqual(['Truck Agendado']);
    const canceladas = await listarVisitasAdmin(app, ctx, HOJE, { ...periodo, situacao: 'cancelada' });
    expect(canceladas.itens.map((v) => v.nome)).toEqual(['Doce Liberado', 'Doce Cancelado']);
  });

  it('exige food_truck.gerenciar', async () => {
    await expect(listarVisitasAdmin(app, { organizacaoId: org.id, usuarioId: morador.id }, HOJE)).rejects.toThrow();
  });
});
