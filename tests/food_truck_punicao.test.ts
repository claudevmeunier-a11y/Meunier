import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bancos, fecharBancos, novaOrganizacao, novoUsuario } from './apoio.js';
import { adicionarParticipante } from '../src/identidade/participacoes.js';
import { criarLicenca, definirModulo } from '../src/plataforma/servico.js';
import { ErroAutorizacao, ErroValidacao } from '../src/nucleo/erros.js';
import { salvarFicha } from '../src/servicos/food_truck_ficha.js';
import { agendarFoodTruck } from '../src/servicos/food_truck.js';
import { anularPunicaoFoodTruck } from '../src/servicos/food_truck_punicao.js';

const app = bancos.app;
const MOTIVO = 'Acidente de trânsito a caminho, comprovado pelo boletim de ocorrência.';

describe('Food Truck: anulação da punição de falta', () => {
  let org: Awaited<ReturnType<typeof novaOrganizacao>>;
  let gestor: { organizacaoId: string; usuarioId: string };
  let ft: { id: string; email: string };
  const ficha = async () => (await bancos.dono.query(
    "SELECT bloqueios_aplicados, faltas_pendentes, to_char(bloqueado_ate, 'YYYY-MM-DD') AS ate FROM servicos.fichas_food_truck WHERE usuario_id = $1",
    [ft.id])).rows[0];

  beforeAll(async () => {
    org = await novaOrganizacao();
    await criarLicenca(bancos.plataforma, { organizacaoId: org.id, tipo: 'especial', modulos: ['portal_morador'], validaDe: '2020-01-01' });
    await definirModulo(bancos.plataforma, org.id, 'portal_morador', true);
    gestor = { organizacaoId: org.id, usuarioId: org.admin.id };
    ft = await novoUsuario('ft_punicao');
    await adicionarParticipante(app, gestor, { email: ft.email, papeis: ['food_truck'] });
    await salvarFicha(app, org.id, ft.id, {
      nome: 'Truck Punido', tipoComida: 'doce', descricao: 'Bolo', whatsapp: '19999990000', responsavelNome: 'Ana Souza',
      cpf: '52998224725', endereco: 'Rua A, 1', placa: 'ABC1D23', tipoVeiculo: 'van', marcaVeiculo: 'Fiat',
      modeloVeiculo: 'Ducato', corVeiculo: 'Branca', aceiteRegulamento: true,
    });
    await bancos.dono.query("UPDATE servicos.fichas_food_truck SET situacao_cadastro = 'aprovado' WHERE usuario_id = $1", [ft.id]);
  });
  afterAll(fecharBancos);

  it('recusa anular quando não há punição', async () => {
    await expect(anularPunicaoFoodTruck(app, gestor, { usuarioId: ft.id, motivo: MOTIVO }))
      .rejects.toThrow('não tem punição');
  });

  it('exige motivo com ao menos 10 caracteres, porque ele fica na auditoria', async () => {
    await expect(anularPunicaoFoodTruck(app, gestor, { usuarioId: ft.id, motivo: 'erro' }))
      .rejects.toThrow('ao menos 10');
  });

  it('remove o bloqueio, devolve a contagem e registra o motivo na auditoria', async () => {
    await bancos.dono.query(
      "UPDATE servicos.fichas_food_truck SET bloqueios_aplicados = 2, faltas_pendentes = 1, bloqueado_ate = current_date + 60 WHERE usuario_id = $1",
      [ft.id]);
    const r = await anularPunicaoFoodTruck(app, gestor, { usuarioId: ft.id, motivo: MOTIVO });
    expect(r).toMatchObject({ nome: 'Truck Punido', bloqueiosRestantes: 1 });

    // O bloqueio sai e a falta deixa de contar para a severidade da próxima.
    expect(await ficha()).toMatchObject({ bloqueios_aplicados: 1, faltas_pendentes: 0, ate: null });

    const evento = (await bancos.dono.query(
      "SELECT dados FROM auditoria.eventos WHERE organizacao_id = $1 AND acao = 'food_truck.punicao_anulada' AND alvo_id = $2",
      [org.id, ft.id])).rows[0];
    expect(evento.dados.motivo).toBe(MOTIVO);
    expect(evento.dados).toMatchObject({ bloqueiosAntes: 2, bloqueiosDepois: 1 });
  });

  it('volta a permitir o agendamento depois da anulação', async () => {
    await bancos.dono.query(
      'UPDATE servicos.fichas_food_truck SET bloqueios_aplicados = 1, bloqueado_ate = current_date + 30 WHERE usuario_id = $1', [ft.id]);
    await expect(agendarFoodTruck(app, org.id, { data: '2032-02-11', categoria: 'doce', nome: 'Truck Punido', agendadoPor: ft.id }))
      .rejects.toThrow('bloqueado');
    await anularPunicaoFoodTruck(app, gestor, { usuarioId: ft.id, motivo: MOTIVO });
    await expect(agendarFoodTruck(app, org.id, { data: '2032-02-11', categoria: 'doce', nome: 'Truck Punido', agendadoPor: ft.id }))
      .resolves.toBeTruthy();
  });

  it('exige food_truck.gerenciar no servidor', async () => {
    const morador = await novoUsuario('morador_punicao');
    await adicionarParticipante(app, gestor, { email: morador.email, papeis: ['morador'] });
    await bancos.dono.query('UPDATE servicos.fichas_food_truck SET bloqueado_ate = current_date + 10 WHERE usuario_id = $1', [ft.id]);
    await expect(anularPunicaoFoodTruck(app, { organizacaoId: org.id, usuarioId: morador.id }, { usuarioId: ft.id, motivo: MOTIVO }))
      .rejects.toThrow(ErroAutorizacao);
  });

  it('não alcança fornecedor de outra organização', async () => {
    const outra = await novaOrganizacao();
    // Com permissão na própria organização, para o teste medir o isolamento e não a autorização.
    await criarLicenca(bancos.plataforma, { organizacaoId: outra.id, tipo: 'especial', modulos: ['portal_morador'], validaDe: '2020-01-01' });
    await definirModulo(bancos.plataforma, outra.id, 'portal_morador', true);
    await expect(anularPunicaoFoodTruck(app, { organizacaoId: outra.id, usuarioId: outra.admin.id }, { usuarioId: ft.id, motivo: MOTIVO }))
      .rejects.toThrow(ErroValidacao);
  });
});
