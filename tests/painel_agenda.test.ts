import { afterAll, describe, expect, it } from 'vitest';
import { bancos, fecharBancos, novaOrganizacao, novoUsuario } from './apoio.js';
import { adicionarParticipante } from '../src/identidade/participacoes.js';
import { criarLicenca, definirModulo } from '../src/plataforma/servico.js';
import { cancelarCompromisso, criarCompromisso, editarCompromisso, listarAgenda, validarCompromisso } from '../src/painel/agenda.js';
import { compromissosDoDia } from '../src/painel/agenda_dia.js';
import { notificacoesAdministracao } from '../src/painel/notificacoes.js';
import { gradeDoMes, hojeSaoPaulo, mesPorExtenso, somarDias, somarMeses } from '../src/painel/datas.js';

afterAll(fecharBancos);

async function orgComModulos() {
  const o = await novaOrganizacao();
  await criarLicenca(bancos.plataforma, { organizacaoId: o.id, tipo: 'especial', modulos: ['portal_morador', 'cadastro_basico'], validaDe: '2020-01-01' });
  await definirModulo(bancos.plataforma, o.id, 'portal_morador', true);
  await definirModulo(bancos.plataforma, o.id, 'cadastro_basico', true);
  return o;
}

describe('agenda completa', () => {
  it('valida horários e monta a grade do mês', () => {
    expect(() => validarCompromisso({ titulo: 'x', tipo: 'outro', data: '2026-12-20', horaInicio: '10:00', horaFim: '09:00' })).toThrow('depois do início');
    expect(() => validarCompromisso({ titulo: 'x', tipo: 'outro', data: '2026-12-20', horaFim: '09:00' })).toThrow('início');
    expect(() => validarCompromisso({ titulo: 'x', tipo: 'nada', data: '2026-12-20' })).toThrow('categoria');
    expect(() => validarCompromisso({ titulo: 'x', tipo: 'outro', data: '2026-13-01' })).toThrow('data');
    const g = gradeDoMes('2026-12-14');
    expect(g).toHaveLength(42);
    expect(g[0]).toBe('2026-11-29');
    expect(somarMeses('2026-12-31', 1)).toBe('2027-01-01');
    expect(mesPorExtenso('2026-12-14')).toBe('dezembro de 2026');
  });

  it('cria, lista, edita, reagenda e cancela com auditoria, travas e notificações', async () => {
    const org = await orgComModulos();
    const ctx = { organizacaoId: org.id, usuarioId: org.admin.id };
    const hoje = hojeSaoPaulo();
    const dia = somarDias(hoje, 3);
    const id = await criarCompromisso(bancos.app, ctx, { titulo: 'Vistoria de obra', tipo: 'outro', data: dia, horaInicio: '10:30', horaFim: '11:30', local: 'Quadra 4', responsavel: 'Setor de Obras' });

    const lista = await listarAgenda(bancos.app, ctx, hoje, somarDias(hoje, 6));
    expect(lista.itens).toEqual([expect.objectContaining({ id, horaInicio: '10:30', horaFim: '11:30', local: 'Quadra 4', calendario: 'associacao', editavel: true })]);
    expect(lista.podeCriar).toBe(true);
    expect(await compromissosDoDia(bancos.app, ctx, dia)).toEqual([{ horario: '10:30', titulo: 'Vistoria de obra', categoria: 'Associação', local: 'Quadra 4' }]);
    expect((await listarAgenda(bancos.app, ctx, hoje, somarDias(hoje, 6), 'restaurante')).itens).toEqual([]);

    // Um colega da administração vê como novo; depois vê a alteração e o cancelamento.
    const colega = await novoUsuario('colega');
    await adicionarParticipante(bancos.app, ctx, { email: colega.email, papeis: ['administrador'] });
    const ctxC = { organizacaoId: org.id, usuarioId: colega.id };
    expect((await notificacoesAdministracao(bancos.app, ctxC, hoje)).map((n) => n.titulo)).toContain('Novo compromisso na agenda');
    expect((await notificacoesAdministracao(bancos.app, ctx, hoje)).some((n) => n.titulo === 'Novo compromisso na agenda')).toBe(false);

    const novoDia = somarDias(hoje, 4);
    await editarCompromisso(bancos.app, ctx, id, { titulo: 'Vistoria de obra', tipo: 'outro', data: novoDia, horaInicio: '14:00' });
    expect((await listarAgenda(bancos.app, ctx, novoDia, novoDia)).itens[0]).toMatchObject({ horaInicio: '14:00', horaFim: null, local: null });
    expect((await notificacoesAdministracao(bancos.app, ctxC, hoje)).map((n) => n.titulo)).toContain('Compromisso alterado');

    await expect(cancelarCompromisso(bancos.app, ctx, id, 'x')).rejects.toThrow('motivo');
    await cancelarCompromisso(bancos.app, ctx, id, 'Chuva forte');
    expect((await listarAgenda(bancos.app, ctx, hoje, somarDias(hoje, 6))).itens).toEqual([]);
    await expect(editarCompromisso(bancos.app, ctx, id, { titulo: 'x', tipo: 'outro', data: novoDia })).rejects.toThrow('já cancelado');
    expect((await notificacoesAdministracao(bancos.app, ctxC, hoje)).map((n) => n.titulo)).toEqual(['Compromisso cancelado']);

    const aud = await bancos.dono.query(`SELECT acao, dados FROM auditoria.eventos WHERE organizacao_id = $1 AND alvo_id = $2 ORDER BY criado_em`, [org.id, id]);
    expect(aud.rows.map((r) => r.acao)).toEqual(['evento_associacao_criado', 'evento_associacao_alterado', 'evento_associacao_cancelado']);
    expect(aud.rows[1].dados).toEqual({ dataAnterior: dia, dataNova: novoDia });
  });

  it('não altera eventos do Restaurante, isola organizações e exige permissão', async () => {
    const org = await orgComModulos();
    const ctx = { organizacaoId: org.id, usuarioId: org.admin.id };
    const hoje = hojeSaoPaulo();
    const r = await bancos.dono.query(
      `INSERT INTO servicos.eventos_associacao (organizacao_id, titulo, tipo, data, criado_por, agenda) VALUES ($1, 'Noite italiana', 'outro', $2, $3, 'restaurante') RETURNING id`,
      [org.id, hoje, org.admin.id],
    );
    const idRest = r.rows[0].id;
    // O administrador de teste também é gestor do sistema, mas o Restaurante continua só consulta aqui.
    expect((await listarAgenda(bancos.app, ctx, hoje, hoje)).itens[0]).toMatchObject({ calendario: 'restaurante', editavel: false });
    await expect(cancelarCompromisso(bancos.app, ctx, idRest, 'Teste de bloqueio')).rejects.toThrow('outro módulo');
    await expect(criarCompromisso(bancos.app, ctx, { titulo: 'x', tipo: 'outro', data: hoje, calendario: 'restaurante' })).rejects.toThrow('Sem permissão');

    const outra = await orgComModulos();
    const ctxO = { organizacaoId: outra.id, usuarioId: outra.admin.id };
    expect((await listarAgenda(bancos.app, ctxO, hoje, hoje)).itens).toEqual([]);
    await expect(cancelarCompromisso(bancos.app, ctxO, idRest, 'Invasão')).rejects.toThrow('não encontrado');

    const m = await novoUsuario('morador');
    await adicionarParticipante(bancos.app, ctx, { email: m.email, papeis: ['morador'] });
    await expect(criarCompromisso(bancos.app, { organizacaoId: org.id, usuarioId: m.id }, { titulo: 'x', tipo: 'outro', data: hoje })).rejects.toThrow('agenda.criar');
  });
});
