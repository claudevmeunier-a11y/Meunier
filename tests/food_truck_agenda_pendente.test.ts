import { afterAll, describe, expect, it } from 'vitest';
import { bancos, fecharBancos, novaOrganizacao, novoUsuario } from './apoio.js';
import { agendarFoodTruck } from '../src/servicos/food_truck.js';
import { listarFornecedores } from '../src/servicos/food_truck_fornecedores.js';
import { criarLicenca, definirModulo } from '../src/plataforma/servico.js';
import { publicarVisitasPendentes } from '../src/servicos/publicacao_agenda/pendentes.js';

const { app, dono } = bancos;
afterAll(fecharBancos);

async function cenario(data: string) {
  const org = await novaOrganizacao();
  const quem = await novoUsuario('ft_pendente');
  await dono.query(`INSERT INTO servicos.fichas_food_truck (organizacao_id, usuario_id, nome, tipo_comida, descricao, responsavel_nome, endereco, placa, whatsapp, situacao_cadastro)
    VALUES ($1,$2,'Pendente','doce','Teste','Pessoa Fictícia','Rua Um','ABC1D23','17999990000','aprovado')`, [org.id, quem.id]);
  const id = await agendarFoodTruck(app, org.id, { data, categoria: 'doce', nome: 'Pendente', agendadoPor: quem.id, criarEvento: async () => { throw new Error('agenda fora'); } });
  const evento = async () => (await dono.query('SELECT evento_id FROM servicos.agendamentos_food_truck WHERE id=$1', [id])).rows[0].evento_id;
  return { org, quem, id, evento };
}

describe('visita reservada com a agenda do Google fora', () => {
  it('é publicada depois, uma única vez', async () => {
    const c = await cenario('2030-06-07');
    let chamadas = 0;
    const deps = { buscar: async () => null, publicar: async () => { chamadas++; return 'evt-depois'; }, excluir: async () => {} };
    expect(await publicarVisitasPendentes(app, c.org.id, '2030-06-01', deps)).toEqual({ publicados: 1, falhas: 0 });
    expect(await c.evento()).toBe('evt-depois');
    expect(await publicarVisitasPendentes(app, c.org.id, '2030-06-01', deps)).toEqual({ publicados: 0, falhas: 0 });
    expect(chamadas).toBe(1);
  });

  it('reaproveita o evento que o Google já tinha criado', async () => {
    const c = await cenario('2030-06-14');
    let recebido: string | undefined;
    await publicarVisitasPendentes(app, c.org.id, '2030-06-01', {
      buscar: async () => 'evt-existente',
      publicar: async (_p, _o, d) => { recebido = d.eventoId; return d.eventoId!; },
    });
    expect(recebido).toBe('evt-existente');
    expect(await c.evento()).toBe('evt-existente');
  });

  it('continua pendente quando o Google segue fora', async () => {
    const c = await cenario('2030-06-21');
    const r = await publicarVisitasPendentes(app, c.org.id, '2030-06-01', { buscar: async () => { throw new Error('fora'); } });
    expect(r).toEqual({ publicados: 0, falhas: 1 });
    expect(await c.evento()).toBeNull();
  });
});

describe('lista de fornecedores sem e-mail real', () => {
  it('mostra só quem está com endereço provisório', async () => {
    const c = await cenario('2030-06-28');
    await criarLicenca(bancos.plataforma, { organizacaoId: c.org.id, tipo: 'especial', modulos: ['portal_morador'], validaDe: '2020-01-01' });
    await definirModulo(bancos.plataforma, c.org.id, 'portal_morador', true);
    const ctx = { organizacaoId: c.org.id, usuarioId: c.org.admin.id };
    await dono.query('UPDATE identidade.usuarios SET email=$2 WHERE id=$1', [c.quem.id, `x-${c.quem.id}@example.com`]);
    expect(await listarFornecedores(app, ctx, '2030-06-01', { semEmail: true })).toHaveLength(0);
    await dono.query('UPDATE identidade.usuarios SET email=$2 WHERE id=$1', [c.quem.id, `x-${c.quem.id}@cadastro.goldenpark.invalid`]);
    expect(await listarFornecedores(app, ctx, '2030-06-01', { semEmail: true })).toHaveLength(1);
  });
});
