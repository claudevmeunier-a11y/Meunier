import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bancos, fecharBancos, novaOrganizacao, novoUsuario } from './apoio.js';
import { adicionarParticipante } from '../src/identidade/participacoes.js';
import { criarLicenca, definirModulo } from '../src/plataforma/servico.js';
import { comOrganizacao } from '../src/nucleo/db.js';
import { ErroValidacao } from '../src/nucleo/erros.js';
import { agendarFoodTruck } from '../src/servicos/food_truck.js';
import { salvarFicha } from '../src/servicos/food_truck_ficha.js';
import { confirmarVisita, marcarFaltaDaAdministracao, podeConfirmarPresenca, processarPrazos } from '../src/servicos/food_truck_automacao.js';

const app = bancos.app;
/** Hora de Brasília (UTC-3) convertida para Date. */
const brasilia = (y: number, m: number, d: number, h: number, min = 0) => new Date(Date.UTC(y, m - 1, d, h + 3, min));
const naoEnvia = async () => {};

describe('faltas e bloqueios do Food Truck', () => {
  let org: Awaited<ReturnType<typeof novaOrganizacao>>;
  let ft: { id: string; email: string };
  const base = { nome: 'Truck Azul', tipoComida: 'salgado', descricao: 'Coxinha', whatsapp: '19999990000', responsavelNome: 'Maria Silva', cpf: '52998224725', endereco: 'Rua das Flores, 10', placa: 'ABC1D23', tipoVeiculo: 'caminhao', marcaVeiculo: 'Ford', modeloVeiculo: 'Cargo 816', corVeiculo: 'Branco' };

  async function visita(data: string, estado = 'agendada') {
    return comOrganizacao(app, org.id, async (c) => {
      const r = await c.query(
        `INSERT INTO servicos.agendamentos_food_truck (organizacao_id, data, categoria, nome, agendado_por, estado)
         VALUES ($1, $2, 'salgado', 'Truck Azul', $3, $4) RETURNING id`,
        [org.id, data, ft.id, estado],
      );
      return r.rows[0].id as string;
    });
  }
  async function ficha() {
    return comOrganizacao(app, org.id, async (c) => {
      const r = await c.query("SELECT bloqueios_aplicados, to_char(bloqueado_ate, 'YYYY-MM-DD') AS ate FROM servicos.fichas_food_truck WHERE usuario_id = $1", [ft.id]);
      return r.rows[0] as { bloqueios_aplicados: number; ate: string | null };
    });
  }
  async function estado(id: string) {
    return comOrganizacao(app, org.id, async (c) => (await c.query('SELECT estado FROM servicos.agendamentos_food_truck WHERE id = $1', [id])).rows[0].estado as string);
  }

  beforeAll(async () => {
    org = await novaOrganizacao();
    await criarLicenca(bancos.plataforma, { organizacaoId: org.id, tipo: 'especial', modulos: ['portal_morador'], validaDe: '2020-01-01' });
    await definirModulo(bancos.plataforma, org.id, 'portal_morador', true);
    ft = await novoUsuario('ft_falta');
    const gestor = { organizacaoId: org.id, usuarioId: org.admin.id };
    await adicionarParticipante(app, gestor, { email: ft.email, papeis: ['food_truck'] });
    await salvarFicha(app, org.id, ft.id, { ...base, aceiteRegulamento: true });
    await bancos.dono.query("UPDATE servicos.fichas_food_truck SET situacao_cadastro = 'aprovado' WHERE usuario_id = $1", [ft.id]);
  });
  afterAll(fecharBancos);

  const agendar = (data: string, agora: Date) => agendarFoodTruck(app, org.id, { data, categoria: 'salgado', nome: 'Truck', agendadoPor: ft.id, agora });

  it('1ª falta: bloqueia 1 mês para novos agendamentos e mantém as visitas marcadas', async () => {
    const v1 = await visita('2030-04-01');
    const marcada = await visita('2030-04-10');
    await processarPrazos(app, org.id, brasilia(2030, 4, 1, 16, 1), naoEnvia);
    expect(await estado(v1)).toBe('falta');
    expect(await estado(marcada)).toBe('agendada');
    const f = await ficha();
    expect(f.ate).toBe('2030-05-01');
    expect(f.bloqueios_aplicados).toBe(1);
    await expect(agendar('2030-04-20', brasilia(2030, 4, 2, 9))).rejects.toBeInstanceOf(ErroValidacao);
    // Nem para data depois do fim do bloqueio, enquanto ele estiver em vigor.
    await expect(agendar('2030-06-01', brasilia(2030, 4, 2, 9))).rejects.toThrow('01/05/2030');
    // A visita mantida pode ser confirmada normalmente.
    await confirmarVisita(app, org.id, marcada, ft.id, brasilia(2030, 4, 10, 10));
  });

  it('o portal oferece a confirmação da véspera até as 16h do dia, só para visita ainda não confirmada', () => {
    const d = '2030-04-10';
    expect(podeConfirmarPresenca(d, 'agendada', brasilia(2030, 4, 8, 23, 59), 16)).toBe(false);
    expect(podeConfirmarPresenca(d, 'agendada', brasilia(2030, 4, 9, 0, 1), 16)).toBe(true);
    expect(podeConfirmarPresenca(d, 'agendada', brasilia(2030, 4, 10, 15, 59), 16)).toBe(true);
    expect(podeConfirmarPresenca(d, 'agendada', brasilia(2030, 4, 10, 16), 16)).toBe(false);
    expect(podeConfirmarPresenca(d, 'confirmada', brasilia(2030, 4, 10, 10), 16)).toBe(false);
  });

  it('depois do bloqueio, o food truck volta a poder marcar', async () => {
    await agendar('2030-06-01', brasilia(2030, 5, 2, 9));
  });

  it('2ª falta: 3 meses e cancela só as visitas do período bloqueado', async () => {
    await visita('2030-06-10');
    const dentro = await visita('2030-07-15');
    const limite = await visita('2030-09-10');
    const depois = await visita('2030-09-20');
    await comOrganizacao(app, org.id, (c) => c.query("UPDATE servicos.agendamentos_food_truck SET evento_id = 'ev-dentro' WHERE id = $1", [dentro]));
    const textos: string[] = [];
    const r = await processarPrazos(app, org.id, brasilia(2030, 6, 10, 16, 1), async (a) => { textos.push(a.texto); });
    expect((await ficha()).ate).toBe('2030-09-10');
    expect(await estado(dentro)).toBe('cancelada');
    expect(await estado(limite)).toBe('cancelada');
    expect(await estado(depois)).toBe('agendada');
    expect(r.eventosParaRemover).toEqual(['ev-dentro']);
    expect(textos.some((t) => t.includes('15/07/2030, 10/09/2030'))).toBe(true);
    const aud = await bancos.dono.query("SELECT dados FROM auditoria.eventos WHERE organizacao_id = $1 AND acao = 'food_truck.falta_punida' ORDER BY (dados->>'ordem')::int DESC LIMIT 1", [org.id]);
    expect(aud.rows[0].dados.visitasCanceladas).toEqual(['2030-07-15', '2030-09-10']);
  });

  it('confirmou e não compareceu: a administração marca; 3ª falta dá 6 meses', async () => {
    const id = await visita('2030-10-01');
    const proxima = await visita('2030-10-20');
    await confirmarVisita(app, org.id, id, ft.id, brasilia(2030, 10, 1, 10));
    await processarPrazos(app, org.id, brasilia(2030, 10, 1, 16, 1), naoEnvia);
    expect(await estado(id)).toBe('confirmada');
    const r = await marcarFaltaDaAdministracao(app, { organizacaoId: org.id, usuarioId: org.admin.id }, id, brasilia(2030, 10, 2, 10), naoEnvia);
    expect(r.visitasCanceladas).toBe(1);
    expect(await estado(id)).toBe('falta');
    expect(await estado(proxima)).toBe('cancelada');
    expect((await ficha()).ate).toBe('2031-04-01');
  });
});
