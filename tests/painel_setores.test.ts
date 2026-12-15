import { afterAll, describe, expect, it } from 'vitest';
import { bancos, fecharBancos, novaOrganizacao, novoUsuario } from './apoio.js';
import { pedidoConfirmado } from './apoio_mudanca.js';
import { adicionarParticipante } from '../src/identidade/participacoes.js';
import { criarLicenca, definirModulo } from '../src/plataforma/servico.js';
import { decidirAutorizacaoMudanca } from '../src/servicos/servico.js';
import { meuPedidoMudanca } from '../src/servicos/acompanhamento_pedido.js';
import { montarAcompanhamento } from '../src/servicos/acompanhamento.js';
import { detalheMudanca, encaminharProximoSetor, pareceresDoPedido, registrarParecer } from '../src/painel/processo.js';
import { notificacoesAdministracao } from '../src/painel/notificacoes.js';
import { hojeSaoPaulo } from '../src/painel/datas.js';

afterAll(fecharBancos);

describe('encaminhamento entre setores (registro sem bloqueio)', () => {
  it('parecer, encaminhamento, acompanhamento do morador, aviso ao Setor de Obras e auditoria', async () => {
    const org = await novaOrganizacao();
    await criarLicenca(bancos.plataforma, { organizacaoId: org.id, tipo: 'especial', modulos: ['portal_morador', 'cadastro_basico'], validaDe: '2020-01-01' });
    await definirModulo(bancos.plataforma, org.id, 'portal_morador', true);
    await definirModulo(bancos.plataforma, org.id, 'cadastro_basico', true);
    const ctx = { organizacaoId: org.id, usuarioId: org.admin.id };
    const prot = await pedidoConfirmado(bancos.app, org, { nome: 'Pessoa Setor', email: 'setor@teste.invalid', unidade: 'Q30-L1', dataPrevista: '2027-07-01' });
    const id = (await bancos.dono.query('SELECT id FROM servicos.autorizacoes_mudanca WHERE protocolo = $1', [prot])).rows[0].id as string;
    await bancos.dono.query(
      `INSERT INTO servicos.documentos_mudanca (organizacao_id, autorizacao_id, tipo, nome, tipo_mime, tamanho, dados) VALUES ($1, $2, 'documento_identidade', 'rg.pdf', 'application/pdf', 4, '\\x25504446')`,
      [org.id, id],
    );

    expect((await pareceresDoPedido(bancos.app, ctx, id)).setorAtual).toBe('administradora');
    await expect(encaminharProximoSetor(bancos.app, ctx, id)).rejects.toThrow('parecer "conferido"');
    await expect(registrarParecer(bancos.app, ctx, id, 'pendencia')).rejects.toThrow('Descreva');
    await registrarParecer(bancos.app, ctx, id, 'pendencia', 'Contrato sem assinatura');
    expect((await meuPedidoMudanca(bancos.app, ctx, 'setor@teste.invalid'))!.pareceres).toEqual({ administradora: 'pendencia' });
    const comPendencia = montarAcompanhamento((await meuPedidoMudanca(bancos.app, ctx, 'setor@teste.invalid'))!);
    expect(comPendencia.situacao).toBe('pendencia');

    await registrarParecer(bancos.app, ctx, id, 'conferido');
    expect(await encaminharProximoSetor(bancos.app, ctx, id)).toBe('administracao');
    await registrarParecer(bancos.app, ctx, id, 'conferido', 'Cadastro conferido');
    // Um colega do Setor de Obras recebe o aviso; quem encaminhou, não.
    const obras = await novoUsuario('obras');
    await adicionarParticipante(bancos.app, ctx, { email: obras.email, papeis: ['obras'] });
    expect(await encaminharProximoSetor(bancos.app, ctx, id)).toBe('obras');
    await expect(encaminharProximoSetor(bancos.app, ctx, id)).rejects.toThrow('decisão final');

    const d = (await detalheMudanca(bancos.app, ctx, id))!;
    expect(d.acompanhamento.etapas.map((e) => e.status).slice(0, 5)).toEqual(['concluido', 'concluido', 'concluido', 'concluido', 'em_andamento']);
    expect(d.historico.map((h) => h.acao)).toEqual(expect.arrayContaining(['Encaminhado para Administração do Golden Park', 'Encaminhado para Setor de Obras']));

    const avisos = await notificacoesAdministracao(bancos.app, { organizacaoId: org.id, usuarioId: obras.id }, hojeSaoPaulo());
    expect(avisos.map((n) => n.titulo)).toContain('Processo encaminhado ao Setor de Obras');
    expect((await notificacoesAdministracao(bancos.app, ctx, hojeSaoPaulo())).some((n) => n.titulo === 'Processo encaminhado ao Setor de Obras')).toBe(false);

    const aud = await bancos.dono.query(`SELECT acao, dados FROM auditoria.eventos WHERE organizacao_id = $1 AND alvo_id = $2 AND acao LIKE 'autorizacao_mudanca_%' ORDER BY criado_em`, [org.id, id]);
    expect(aud.rows.filter((r) => r.acao === 'autorizacao_mudanca_encaminhada').map((r) => r.dados)).toEqual([{ de: 'administradora', para: 'administracao' }, { de: 'administracao', para: 'obras' }]);

    // Sem bloqueio: a decisão final segue a regra existente (a recusa continua possível em qualquer setor).
    await decidirAutorizacaoMudanca(bancos.app, ctx, id, 'recusada', 'Teste');
    await expect(registrarParecer(bancos.app, ctx, id, 'conferido')).rejects.toThrow('já foi decidido');
  });
});
