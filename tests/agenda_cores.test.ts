import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bancos, fecharBancos, novaOrganizacao, novoUsuario } from './apoio.js';
import { comOrganizacao } from '../src/nucleo/db.js';
import { adicionarParticipante } from '../src/identidade/participacoes.js';
import { criarLicenca, definirModulo } from '../src/plataforma/servico.js';
import { CORES_PADRAO, definirCoresAgenda, lerCoresAgenda, validarCoresNaApi } from '../src/servicos/publicacao_agenda/cores.js';
import { executarCorrecao, levantarEventosVinculados, resumoRelatorio, reverterCorrecao, simularCorrecao, type GoogleCores } from '../src/servicos/publicacao_agenda/correcao_cores.js';

const app = bancos.app;

/** Google Agenda falso em memória: eventos por id, com contagem de alterações. */
function googleFalso(inicial: Record<string, string | null>) {
  const eventos = new Map(Object.entries(inicial));
  const alteracoes: string[] = [];
  const g: GoogleCores = {
    obter: async (_c, id) => (eventos.has(id) ? { colorId: eventos.get(id) ?? null } : null),
    alterar: async (_c, id, cor) => { alteracoes.push(id); eventos.set(id, cor); },
  };
  return { g, eventos, alteracoes };
}

describe('Agenda Oficial: identidade visual e correção retroativa', () => {
  let org: Awaited<ReturnType<typeof novaOrganizacao>>;
  let gestor: { organizacaoId: string; usuarioId: string };
  let comum: { organizacaoId: string; usuarioId: string };

  beforeAll(async () => {
    org = await novaOrganizacao();
    await criarLicenca(bancos.plataforma, { organizacaoId: org.id, tipo: 'especial', modulos: ['cadastro_basico'], validaDe: '2020-01-01' });
    await definirModulo(bancos.plataforma, org.id, 'cadastro_basico', true);
    gestor = { organizacaoId: org.id, usuarioId: org.admin.id };
    const u = await novoUsuario('adm-cores');
    await adicionarParticipante(app, gestor, { email: u.email, papeis: ['administrador'] });
    comum = { organizacaoId: org.id, usuarioId: u.id };
  });
  afterAll(fecharBancos);

  it('padrão global e alteração somente pelo Gestor do Sistema, com auditoria', async () => {
    expect(await lerCoresAgenda(app, org.id)).toEqual({ food_truck_salgado: '6', food_truck_doce: '4', food_truck_livre: '10', restaurante: '5', associacao: '9' });
    await expect(definirCoresAgenda(app, comum, { restaurante: '7' })).rejects.toThrow();
    await expect(definirCoresAgenda(app, gestor, { restaurante: '99' })).rejects.toThrow('Cor inválida');
    expect(await definirCoresAgenda(app, gestor, { restaurante: '7', associacao: '9' })).toBe(1);
    expect((await lerCoresAgenda(app, org.id)).restaurante).toBe('7');
    const t = await bancos.dono.query("SELECT dados FROM auditoria.eventos WHERE organizacao_id = $1 AND acao = 'cores_agenda_definidas'", [org.id]);
    expect(t.rows[0].dados).toEqual({ restaurante: { anterior: '5', nova: '7' } });
    await definirCoresAgenda(app, gestor, { restaurante: CORES_PADRAO.restaurante });
  });

  it('confere as cores na paleta da API (colors.get)', async () => {
    expect(await validarCoresNaApi({ ...CORES_PADRAO }, async () => ({ '4': {}, '5': {}, '6': {}, '9': {}, '10': {} }))).toEqual([]);
    expect(await validarCoresNaApi({ ...CORES_PADRAO }, async () => ({ '4': {}, '6': {} }))).toEqual(['food_truck_livre', 'restaurante', 'associacao']);
  });

  it('simula, corrige só o necessário pela categoria cadastrada, é idempotente e reverte sem sobrescrever mudanças posteriores', async () => {
    const salg = await novoUsuario('ft-salg'); const doce = await novoUsuario('ft-doce'); const semFicha = await novoUsuario('ft-sem');
    await comOrganizacao(app, org.id, async (c) => {
      await c.query(`INSERT INTO servicos.fichas_food_truck (organizacao_id, usuario_id, situacao_cadastro, nome, tipo_comida, descricao, whatsapp) VALUES
        ($1, $2, 'aprovado', 'Salgado Bom', 'salgado', 'Lanches', '11999990000'), ($1, $3, 'aprovado', 'Doce Bom', 'doce', 'Doces', '11999990000')`, [org.id, salg.id, doce.id]);
      // Salgado ocupando a vaga livre: a cor segue a categoria cadastrada (laranja).
      await c.query(`INSERT INTO servicos.agendamentos_food_truck (organizacao_id, data, categoria, nome, agendado_por, estado, evento_id) VALUES
        ($1, '2037-01-05', 'livre', 'Salgado Bom', $2, 'confirmada', 'ev-salg'),
        ($1, '2037-01-06', 'doce', 'Doce Bom', $3, 'agendada', 'ev-doce'),
        ($1, '2037-01-07', 'salgado', 'Sem Ficha', $4, 'agendada', 'ev-sem'),
        ($1, '2037-01-08', 'salgado', 'Salgado Bom', $2, 'cancelada', 'ev-apagado'),
        ($1, '2037-01-09', 'salgado', 'Salgado Bom', $2, 'agendada', NULL)`, [org.id, salg.id, doce.id, semFicha.id]);
    });
    const { g, eventos, alteracoes } = googleFalso({ 'ev-salg': null, 'ev-doce': '4', 'ev-sem': null, 'ev-manual': '3' });
    const itens = await levantarEventosVinculados(app, org.id, 'cal');
    expect(itens.map((i) => i.eventoId)).toEqual(['ev-salg', 'ev-doce', 'ev-sem', 'ev-apagado']); // sem vínculo não entra; manual nunca aparece

    const sim = await simularCorrecao(itens, g);
    expect(sim.map((l) => [l.eventoId, l.situacao, l.corEsperada])).toEqual([
      ['ev-salg', 'corrigir', '6'], ['ev-doce', 'correta', '4'], ['ev-sem', 'pendente', null], ['ev-apagado', 'nao_encontrado', '6'],
    ]);
    expect(alteracoes).toEqual([]); // simulação não altera nada
    expect(resumoRelatorio(sim)).toMatchObject({ analisados: 4, corretos: 1, aCorrigir: 1, pendentes: 1, naoEncontrados: 1, foodTruck: 4 });

    const exec = await executarCorrecao(app, org.id, gestor.usuarioId, sim, g, { lote: 'lote-teste' });
    expect(resumoRelatorio(exec)).toMatchObject({ corrigidos: 1, falhas: 0 });
    expect(eventos.get('ev-salg')).toBe('6');
    expect(eventos.get('ev-manual')).toBe('3');

    // Rodar de novo não altera nada.
    const exec2 = await executarCorrecao(app, org.id, gestor.usuarioId, await simularCorrecao(itens, g), g, { lote: 'lote-teste-2' });
    expect(resumoRelatorio(exec2).corrigidos).toBe(0);
    expect(alteracoes).toEqual(['ev-salg']);

    // Reversão volta à cor anterior; se alguém mudou a cor depois, mantém.
    expect(await reverterCorrecao(app, org.id, gestor.usuarioId, 'lote-teste', g)).toEqual({ revertidos: 1, mantidos: 0, falhas: 0 });
    expect(eventos.get('ev-salg')).toBeNull();
    eventos.set('ev-salg', '11');
    expect(await reverterCorrecao(app, org.id, gestor.usuarioId, 'lote-teste', g)).toEqual({ revertidos: 0, mantidos: 1, falhas: 0 });
    const trilha = await bancos.dono.query("SELECT dados FROM auditoria.eventos WHERE organizacao_id = $1 AND acao = 'cor_evento_agenda_corrigida' AND dados->>'lote' = 'lote-teste'", [org.id]);
    expect(trilha.rows[0].dados).toMatchObject({ eventoId: 'ev-salg', calendarId: 'cal', anterior: null, nova: '6', resultado: 'corrigido' });
  });
});
