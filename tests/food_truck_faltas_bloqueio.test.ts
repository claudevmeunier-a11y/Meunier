import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bancos, fecharBancos, novaOrganizacao, novoUsuario } from './apoio.js';
import { adicionarParticipante } from '../src/identidade/participacoes.js';
import { criarLicenca, definirModulo } from '../src/plataforma/servico.js';
import { comOrganizacao } from '../src/nucleo/db.js';
import { ErroValidacao } from '../src/nucleo/erros.js';
import { agendarFoodTruck } from '../src/servicos/food_truck.js';
import { salvarFicha } from '../src/servicos/food_truck_ficha.js';
import { confirmarVisita, marcarFaltaDaAdministracao, processarPrazos } from '../src/servicos/food_truck_automacao.js';

const app = bancos.app;
/** Hora de Brasília (UTC-3) convertida para Date. */
const brasilia = (y: number, m: number, d: number, h: number, min = 0) => new Date(Date.UTC(y, m - 1, d, h + 3, min));
const naoEnvia = async () => {};

describe('faltas e bloqueios do Food Truck', () => {
  let org: Awaited<ReturnType<typeof novaOrganizacao>>;
  let ft: { id: string; email: string };
  const base = { nome: 'Truck Azul', tipoComida: 'salgado', descricao: 'Coxinha', whatsapp: '19999990000', responsavelNome: 'Maria Silva', cpf: '52998224725', endereco: 'Rua das Flores, 10', placa: 'ABC1D23', tipoVeiculo: 'caminhao', marcaVeiculo: 'Ford', modeloVeiculo: 'Cargo 816' };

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
      const r = await c.query("SELECT faltas_pendentes, bloqueios_aplicados, to_char(bloqueado_ate, 'YYYY-MM-DD') AS ate FROM servicos.fichas_food_truck WHERE usuario_id = $1", [ft.id]);
      return r.rows[0] as { faltas_pendentes: number; bloqueios_aplicados: number; ate: string | null };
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

  it('não cancelou até 16h: falta automática; a 2ª falta bloqueia por 1 mês', async () => {
    const v1 = await visita('2030-04-01');
    await processarPrazos(app, org.id, brasilia(2030, 4, 1, 16, 1), naoEnvia);
    expect(await estado(v1)).toBe('falta');
    expect((await ficha()).faltas_pendentes).toBe(1);

    await visita('2030-04-02');
    await processarPrazos(app, org.id, brasilia(2030, 4, 2, 16, 1), naoEnvia);
    const f = await ficha();
    expect(f.ate).toBe('2030-05-02');
    expect(f.bloqueios_aplicados).toBe(1);

    await expect(agendarFoodTruck(app, org.id, { data: '2030-04-20', categoria: 'salgado', nome: 'Truck', agendadoPor: ft.id })).rejects.toBeInstanceOf(ErroValidacao);
  });

  it('depois do bloqueio, o food truck volta a poder marcar', async () => {
    await agendarFoodTruck(app, org.id, { data: '2030-06-01', categoria: 'salgado', nome: 'Truck', agendadoPor: ft.id });
  });

  it('a próxima escada de bloqueio é de 3 meses', async () => {
    await visita('2030-06-10');
    await processarPrazos(app, org.id, brasilia(2030, 6, 10, 16, 1), naoEnvia);
    await visita('2030-06-11');
    await processarPrazos(app, org.id, brasilia(2030, 6, 11, 16, 1), naoEnvia);
    expect((await ficha()).ate).toBe('2030-09-11');
  });

  it('confirmou e não compareceu: não é falta automática; a administração marca', async () => {
    const id = await visita('2030-07-01');
    await confirmarVisita(app, org.id, id, ft.id, brasilia(2030, 7, 1, 10));
    await processarPrazos(app, org.id, brasilia(2030, 7, 1, 16, 1), naoEnvia);
    expect(await estado(id)).toBe('confirmada');
    await marcarFaltaDaAdministracao(app, { organizacaoId: org.id, usuarioId: org.admin.id }, id, brasilia(2030, 7, 2, 10), naoEnvia);
    expect(await estado(id)).toBe('falta');
    expect((await ficha()).faltas_pendentes).toBe(1);
  });
});
