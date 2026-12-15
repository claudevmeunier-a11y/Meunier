import { afterAll, describe, expect, it } from 'vitest';
import { bancos, fecharBancos, novaOrganizacao, novoUsuario } from './apoio.js';
import { pedidoConfirmado } from './apoio_mudanca.js';
import { adicionarParticipante } from '../src/identidade/participacoes.js';
import { criarLicenca, definirModulo } from '../src/plataforma/servico.js';
import { decidirAutorizacaoMudanca } from '../src/servicos/servico.js';
import { colaboradoresAtendimento, definirResponsavel, detalheMudanca } from '../src/painel/processo.js';
import { listarSolicitacoes } from '../src/painel/solicitacoes.js';
import { notificacoesAdministracao } from '../src/painel/notificacoes.js';
import { hojeSaoPaulo } from '../src/painel/datas.js';

afterAll(fecharBancos);

async function orgComModulos() {
  const o = await novaOrganizacao();
  await criarLicenca(bancos.plataforma, { organizacaoId: o.id, tipo: 'especial', modulos: ['portal_morador', 'cadastro_basico'], validaDe: '2020-01-01' });
  await definirModulo(bancos.plataforma, o.id, 'portal_morador', true);
  await definirModulo(bancos.plataforma, o.id, 'cadastro_basico', true);
  return o;
}

describe('responsável pelo atendimento', () => {
  it('assume, atribui, avisa a pessoa e registra histórico e auditoria', async () => {
    const org = await orgComModulos();
    const ctx = { organizacaoId: org.id, usuarioId: org.admin.id };
    const hoje = hojeSaoPaulo();
    const prot = await pedidoConfirmado(bancos.app, org, { nome: 'Pessoa Resp', email: 'resp@teste.invalid', unidade: 'Q8-L1', dataPrevista: '2027-04-01' });
    const id = (await bancos.dono.query('SELECT id FROM servicos.autorizacoes_mudanca WHERE protocolo = $1', [prot])).rows[0].id as string;
    const colega = await novoUsuario('colega');
    await adicionarParticipante(bancos.app, ctx, { email: colega.email, papeis: ['administrador'] });
    const ctxC = { organizacaoId: org.id, usuarioId: colega.id };
    const morador = await novoUsuario('morador');
    await adicionarParticipante(bancos.app, ctx, { email: morador.email, papeis: ['morador'] });

    const pessoas = (await colaboradoresAtendimento(bancos.app, ctx)).map((p) => p.id);
    expect(pessoas).toEqual(expect.arrayContaining([org.admin.id, colega.id]));
    expect(pessoas).not.toContain(morador.id);

    await definirResponsavel(bancos.app, ctx, id, 'assumir');
    expect((await detalheMudanca(bancos.app, ctx, id))!.responsavel!.id).toBe(org.admin.id);
    await expect(definirResponsavel(bancos.app, ctx, id, 'assumir')).rejects.toThrow('já é o responsável');
    await expect(definirResponsavel(bancos.app, ctxC, id, 'assumir')).rejects.toThrow('já tem responsável');
    await expect(definirResponsavel(bancos.app, ctx, id, 'atribuir', morador.id)).rejects.toThrow('não pode atender');
    expect((await listarSolicitacoes(bancos.app, ctx, { filtro: 'minhas' }, hoje)).itens.map((i) => i.protocolo)).toEqual([prot]);
    expect((await listarSolicitacoes(bancos.app, ctxC, { filtro: 'minhas' }, hoje)).total).toBe(0);

    await definirResponsavel(bancos.app, ctx, id, 'atribuir', colega.id);
    expect((await notificacoesAdministracao(bancos.app, ctxC, hoje)).map((n) => n.titulo)).toContain('Solicitação atribuída a você');
    expect((await notificacoesAdministracao(bancos.app, ctx, hoje)).some((n) => n.titulo === 'Solicitação atribuída a você')).toBe(false);
    expect((await listarSolicitacoes(bancos.app, ctxC, { filtro: 'minhas' }, hoje)).total).toBe(1);

    const d = (await detalheMudanca(bancos.app, ctx, id))!;
    expect(d.historico.map((h) => h.acao)).toEqual(expect.arrayContaining(['Atendimento assumido', expect.stringMatching(/^Atendimento atribuído a /)]));
    const aud = await bancos.dono.query(`SELECT acao, dados FROM auditoria.eventos WHERE organizacao_id = $1 AND alvo_id = $2 AND acao LIKE 'autorizacao_mudanca_a%' ORDER BY criado_em`, [org.id, id]);
    expect(aud.rows.map((r) => r.acao)).toEqual(['autorizacao_mudanca_assumida', 'autorizacao_mudanca_atribuida']);
    expect(aud.rows[1].dados).toEqual({ anterior: org.admin.id, novo: colega.id });

    await decidirAutorizacaoMudanca(bancos.app, ctx, id, 'recusada', 'Teste');
    await expect(definirResponsavel(bancos.app, ctx, id, 'atribuir', org.admin.id)).rejects.toThrow('já foi decidido');

    const outra = await orgComModulos();
    await expect(definirResponsavel(bancos.app, { organizacaoId: outra.id, usuarioId: outra.admin.id }, id, 'assumir')).rejects.toThrow('não encontrado');
    await expect(definirResponsavel(bancos.app, { organizacaoId: org.id, usuarioId: morador.id }, id, 'assumir')).rejects.toThrow('servicos.decidir');
  });
});
