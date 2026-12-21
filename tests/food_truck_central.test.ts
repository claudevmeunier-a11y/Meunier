import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bancos, fecharBancos, novaOrganizacao, novoUsuario } from './apoio.js';
import { comOrganizacao } from '../src/nucleo/db.js';
import { adicionarParticipante } from '../src/identidade/participacoes.js';
import { criarLicenca, definirModulo } from '../src/plataforma/servico.js';
import { definirFotoFornecedorAdmin, fornecedoresComFoto, fotoFornecedor, indicadoresFoodTruck, historicoMensalFoodTruck, periodoHistoricoFoodTruck, programacaoDoDia } from '../src/servicos/food_truck_central.js';
import { estadosDasVagas } from '../src/site/barra_vagas_food_truck.js';
import { destinoSeguro } from '../src/site/admin/destino_food_truck.js';

const app = bancos.app;

describe('central de Food Trucks (fase 1): indicadores e programação do dia', () => {
  let org: Awaited<ReturnType<typeof novaOrganizacao>>;
  let gestor: { id: string };
  let morador: { id: string };

  async function ficha(nome: string) {
    const u = await novoUsuario('ft-central');
    await comOrganizacao(app, org.id, (c) => c.query(
      `INSERT INTO servicos.fichas_food_truck (organizacao_id, usuario_id, nome, tipo_comida, descricao, whatsapp, responsavel_nome)
       VALUES ($1, $2, $3, 'salgado', 'Descrição sintética', '11999990000', 'Responsável sintético')`,
      [org.id, u.id, nome],
    ));
    return u;
  }

  async function visita(u: { id: string }, data: string, estado: string, nome: string) {
    await comOrganizacao(app, org.id, (c) => c.query(
      `INSERT INTO servicos.agendamentos_food_truck (organizacao_id, data, categoria, nome, agendado_por, estado)
       VALUES ($1, $2, 'salgado', $3, $4, $5)`,
      [org.id, data, nome, u.id, estado],
    ));
  }

  beforeAll(async () => {
    org = await novaOrganizacao();
    await criarLicenca(bancos.plataforma, { organizacaoId: org.id, tipo: 'especial', modulos: ['portal_morador'], validaDe: '2020-01-01' });
    await definirModulo(bancos.plataforma, org.id, 'portal_morador', true);
    const g = await novoUsuario('gestor-central');
    await adicionarParticipante(app, { organizacaoId: org.id, usuarioId: org.admin.id }, { email: g.email, papeis: ['administrador'] });
    gestor = g;
    const m = await novoUsuario('morador-central');
    await adicionarParticipante(app, { organizacaoId: org.id, usuarioId: org.admin.id }, { email: m.email, papeis: ['morador'] });
    morador = m;
  });
  afterAll(fecharBancos);

  it('foto do fornecedor: só para a gestão do Food Truck e só de fornecedores desta organização', async () => {
    const comFoto = await ficha('Truck Foto');
    const semFoto = await ficha('Truck Sem Foto');
    const png = Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex');
    await bancos.dono.query("UPDATE identidade.usuarios SET foto_perfil = $2, foto_perfil_tipo = 'image/png' WHERE id = $1", [comFoto.id, png]);
    const ctxG = { organizacaoId: org.id, usuarioId: gestor.id };
    expect([...(await fornecedoresComFoto(app, ctxG, [comFoto.id, semFoto.id]))]).toEqual([comFoto.id]);
    expect((await fotoFornecedor(app, ctxG, comFoto.id))?.tipo).toBe('image/png');
    expect(await fotoFornecedor(app, ctxG, semFoto.id)).toBeNull();
    // Usuário com foto mas sem ficha nesta organização (ex.: um morador) não é exposto.
    await bancos.dono.query("UPDATE identidade.usuarios SET foto_perfil = $2, foto_perfil_tipo = 'image/png' WHERE id = $1", [morador.id, png]);
    expect(await fotoFornecedor(app, ctxG, morador.id)).toBeNull();
    await expect(fotoFornecedor(app, { organizacaoId: org.id, usuarioId: morador.id }, comFoto.id)).rejects.toThrow();
    // A administração envia e remove a foto pelo fornecedor; só imagem; só quem tem ficha.
    await definirFotoFornecedorAdmin(app, ctxG, semFoto.id, png);
    expect((await fotoFornecedor(app, ctxG, semFoto.id))?.tipo).toBe('image/png');
    await definirFotoFornecedorAdmin(app, ctxG, semFoto.id, null);
    expect(await fotoFornecedor(app, ctxG, semFoto.id)).toBeNull();
    await expect(definirFotoFornecedorAdmin(app, ctxG, semFoto.id, Buffer.from('texto qualquer'))).rejects.toThrow('JPEG');
    await expect(definirFotoFornecedorAdmin(app, ctxG, morador.id, png)).rejects.toThrow('não encontrado');
    await expect(definirFotoFornecedorAdmin(app, { organizacaoId: org.id, usuarioId: morador.id }, semFoto.id, png)).rejects.toThrow();
  });

  it('conta fornecedores, visitas futuras, fila ativa e faltas pendentes da janela', async () => {
    const hoje = '2032-03-10';
    const a = await ficha('Truck Alfa');
    const b = await ficha('Truck Beta');
    await visita(a, '2032-03-12', 'agendada', 'Truck Alfa');
    await visita(b, '2032-03-12', 'confirmada', 'Truck Beta');
    await visita(a, '2032-03-11', 'cancelada', 'Truck Alfa');
    await visita(b, '2032-03-05', 'confirmada', 'Truck Beta'); // pendente de tratamento
    await visita(a, '2032-01-05', 'confirmada', 'Truck Alfa'); // fora da janela
    const c = await ficha('Truck Gama');
    await bancos.dono.query(
      `INSERT INTO servicos.fila_espera_food_truck (organizacao_id, data, categoria, usuario_id, estado) VALUES ($1, '2032-03-12', 'salgado', $2, 'aguardando')`,
      [org.id, c.id],
    );
    const ind = await indicadoresFoodTruck(app, { organizacaoId: org.id, usuarioId: gestor.id }, hoje);
    // Truck Gama nunca agendou e a conta é anterior a 90 dias da data simulada: fica inativo e sai da contagem.
    expect(ind).toEqual({ fornecedores: 2, visitasAgendadas: 2, naFila: 1, faltasPendentes: 1 });

    const prog = await programacaoDoDia(app, { organizacaoId: org.id, usuarioId: gestor.id }, '2032-03-12');
    expect(prog.agendamentos.map((x) => [x.nome, x.estado, x.responsavel])).toEqual([
      ['Truck Alfa', 'agendada', 'Responsável sintético'],
      ['Truck Beta', 'confirmada', 'Responsável sintético'],
    ]);
    expect(prog.fila).toHaveLength(1);
    expect(prog.fila[0]).toMatchObject({ nome: 'Truck Gama', posicao: 1, estado: 'aguardando' });
  });

  it('consulta um período específico, incluindo meses sem visitas', async () => {
    const ctx = { organizacaoId: org.id, usuarioId: gestor.id };
    const periodos = await historicoMensalFoodTruck(app, ctx, 2032, 3, '2032-01', '2032-03');
    expect(periodos.map((m) => [m.mes, m.total])).toEqual([['2032-01', 1], ['2032-02', 0], ['2032-03', 4]]);
    expect(periodos[2]).toMatchObject({ confirmados: 2, aguardando: 1, cancelados: 1, salgado: 4 });
    expect((await historicoMensalFoodTruck(app, ctx, 2032, 3)).length).toBe(12);
    expect((await historicoMensalFoodTruck(app, ctx, 2032, 3, '2032-02', '2032-02')).map(m => m.total)).toEqual([0]);
  });

  it('exige food_truck.gerenciar no servidor', async () => {
    await expect(indicadoresFoodTruck(app, { organizacaoId: org.id, usuarioId: morador.id }, '2032-03-10')).rejects.toThrow();
    await expect(programacaoDoDia(app, { organizacaoId: org.id, usuarioId: morador.id }, '2032-03-12')).rejects.toThrow();
  });

  it('não mostra dados de outra organização', async () => {
    const outra = await novaOrganizacao();
    await criarLicenca(bancos.plataforma, { organizacaoId: outra.id, tipo: 'especial', modulos: ['portal_morador'], validaDe: '2020-01-01' });
    await definirModulo(bancos.plataforma, outra.id, 'portal_morador', true);
    const ind = await indicadoresFoodTruck(app, { organizacaoId: outra.id, usuarioId: outra.admin.id }, '2032-03-10');
    expect(ind).toEqual({ fornecedores: 0, visitasAgendadas: 0, naFila: 0, faltasPendentes: 0 });
  });
});

describe('central de Food Trucks: apoio da tela', () => {
  it('valida a janela de evolução e o padrão de 12 meses', () => {
    expect(periodoHistoricoFoodTruck(2026, 12)).toEqual({ inicio: '2026-01', fim: '2026-12' });
    expect(periodoHistoricoFoodTruck(2026, 2)).toEqual({ inicio: '2025-03', fim: '2026-02' });
    expect(periodoHistoricoFoodTruck(2026, 12, '2025-11', '2026-02')).toEqual({ inicio: '2025-11', fim: '2026-02' });
    expect(() => periodoHistoricoFoodTruck(2026, 12, '2026-10', '2026-09')).toThrow('posterior');
    expect(() => periodoHistoricoFoodTruck(2026, 12, '2020-01', '2026-12')).toThrow('60 meses');
    expect(() => periodoHistoricoFoodTruck(2026, 12, '2026-13', '2026-12')).toThrow('mês inicial');
  });
  it('distribui ocupadas, reservadas e livres na barra', () => {
    expect(estadosDasVagas(1, 1, 2)).toEqual(['ocupado', 'reservado']);
    expect(estadosDasVagas(0, 0, 1)).toEqual(['livre']);
  });
  it('só aceita retorno para dentro da central', () => {
    expect(destinoSeguro('/admin/food-truck?mes=2032-03&data=2032-03-12')).toBe('/admin/food-truck?mes=2032-03&data=2032-03-12');
    expect(destinoSeguro('https://exemplo.invalid')).toBe('/admin/food-truck');
    expect(destinoSeguro('//exemplo.invalid')).toBe('/admin/food-truck');
    expect(destinoSeguro(null)).toBe('/admin/food-truck');
    expect(destinoSeguro('/admin/food-truck/comparecimento?situacao=aguardando')).toBe('/admin/food-truck/comparecimento?situacao=aguardando');
    expect(destinoSeguro('/admin/food-truck/../perfis')).toBe('/admin/food-truck');
  });
});
