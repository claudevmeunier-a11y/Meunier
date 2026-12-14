import { afterAll, describe, expect, it } from 'vitest';
import { bancos, fecharBancos, novaOrganizacao, novoUsuario } from './apoio.js';
import { pedidoConfirmado } from './apoio_mudanca.js';
import { adicionarParticipante } from '../src/identidade/participacoes.js';
import { criarLicenca, definirModulo } from '../src/plataforma/servico.js';
import { decidirAutorizacaoMudanca } from '../src/servicos/servico.js';
import { minhasSolicitacoes } from '../src/servicos/minhas_solicitacoes.js';
import { detalheMudanca, registrarObservacao, resolverPendencia, solicitarComplementacao } from '../src/painel/processo.js';
import { painelAdministrativo } from '../src/painel/administrativo.js';
import { hojeSaoPaulo } from '../src/painel/datas.js';

afterAll(fecharBancos);

async function orgComModulos() {
  const o = await novaOrganizacao();
  await criarLicenca(bancos.plataforma, { organizacaoId: o.id, tipo: 'especial', modulos: ['portal_morador', 'cadastro_basico'], validaDe: '2020-01-01' });
  await definirModulo(bancos.plataforma, o.id, 'portal_morador', true);
  await definirModulo(bancos.plataforma, o.id, 'cadastro_basico', true);
  return o;
}

const idDe = async (protocolo: string) => (await bancos.dono.query('SELECT id FROM servicos.autorizacoes_mudanca WHERE protocolo = $1', [protocolo])).rows[0].id as string;

describe('detalhe do processo de mudança', () => {
  it('mostra dados, etapas e histórico; registra observação e complementação com auditoria', async () => {
    const org = await orgComModulos();
    const ctx = { organizacaoId: org.id, usuarioId: org.admin.id };
    const prot = await pedidoConfirmado(bancos.app, org, { nome: 'Pessoa Detalhe', email: 'detalhe@teste.invalid', unidade: 'Q3-L1', dataPrevista: '2027-02-01' });
    const id = await idDe(prot);

    const d = await detalheMudanca(bancos.app, ctx, id);
    expect(d!.protocolo).toBe(prot);
    expect(d!.acompanhamento.etapas).toHaveLength(6);
    expect(d!.historico.map((h) => h.acao)).toEqual(['Pedido aberto pelo solicitante', 'E-mail confirmado pelo solicitante', 'Contato confirmado pela administração']);
    expect(await detalheMudanca(bancos.app, ctx, 'nao-e-uuid')).toBeNull();

    await expect(registrarObservacao(bancos.app, ctx, id, {})).rejects.toThrow('Escreva');
    await registrarObservacao(bancos.app, ctx, id, { interna: 'Ligar amanhã', publica: 'Recebemos seu pedido' });
    await solicitarComplementacao(bancos.app, ctx, id, 'Enviar o contrato de aluguel assinado');
    await expect(solicitarComplementacao(bancos.app, ctx, id, 'Enviar o contrato de aluguel assinado')).rejects.toThrow('já foi solicitada');

    const d2 = (await detalheMudanca(bancos.app, ctx, id))!;
    expect(d2.pendencias).toHaveLength(1);
    expect(d2.historico.some((h) => h.observacaoInterna === 'Ligar amanhã' && h.observacaoPublica === 'Recebemos seu pedido')).toBe(true);
    // O morador vê a mesma pendência no acompanhamento (fonte única).
    const morador = await minhasSolicitacoes(bancos.app, ctx, 'detalhe@teste.invalid', null, 1);
    expect(morador.itens[0]!.situacao).toBe('pendencia');

    await resolverPendencia(bancos.app, ctx, id, d2.pendencias[0]!.id);
    await expect(resolverPendencia(bancos.app, ctx, id, d2.pendencias[0]!.id)).rejects.toThrow('já resolvida');
    expect((await minhasSolicitacoes(bancos.app, ctx, 'detalhe@teste.invalid', null, 1)).itens[0]!.situacao).toBe('analise');

    const aud = await bancos.dono.query(`SELECT acao FROM auditoria.eventos WHERE organizacao_id = $1 AND alvo_id = $2 ORDER BY criado_em`, [org.id, id]);
    expect(aud.rows.map((r) => r.acao)).toEqual(expect.arrayContaining(['autorizacao_mudanca_observacao', 'autorizacao_mudanca_complementacao', 'autorizacao_mudanca_pendencia_resolvida']));
    expect((await painelAdministrativo(bancos.app, ctx, hojeSaoPaulo())).indicadores.emAnalise).toBe(1);

    // Decidido, o pedido não aceita novas movimentações.
    await decidirAutorizacaoMudanca(bancos.app, ctx, id, 'recusada', 'Teste');
    await expect(registrarObservacao(bancos.app, ctx, id, { interna: 'x' })).rejects.toThrow('já foi decidido');
    expect((await detalheMudanca(bancos.app, ctx, id))!.historico.at(-1)!.acao).toBe('Pedido recusado');
  });

  it('isola organizações e exige servicos.decidir', async () => {
    const org = await orgComModulos();
    const prot = await pedidoConfirmado(bancos.app, org, { nome: 'Pessoa Isolada', email: 'iso@teste.invalid', unidade: 'Q4-L1', dataPrevista: '2027-02-01' });
    const id = await idDe(prot);
    const outra = await orgComModulos();
    const ctxOutra = { organizacaoId: outra.id, usuarioId: outra.admin.id };
    expect(await detalheMudanca(bancos.app, ctxOutra, id)).toBeNull();
    await expect(registrarObservacao(bancos.app, ctxOutra, id, { interna: 'invasão' })).rejects.toThrow('não encontrado');
    const m = await novoUsuario('morador');
    await adicionarParticipante(bancos.app, { organizacaoId: org.id, usuarioId: org.admin.id }, { email: m.email, papeis: ['morador'] });
    await expect(detalheMudanca(bancos.app, { organizacaoId: org.id, usuarioId: m.id }, id)).rejects.toThrow('servicos.decidir');
  });
});
