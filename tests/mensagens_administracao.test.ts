import { afterAll, describe, expect, it } from 'vitest';
import { bancos, fecharBancos, novaOrganizacao } from './apoio.js';
import { pedidoConfirmado } from './apoio_mudanca.js';
import { criarLicenca, definirModulo } from '../src/plataforma/servico.js';
import { meuPedidoMudanca } from '../src/servicos/acompanhamento_pedido.js';
import { registrarObservacao, resolverPendencia, solicitarComplementacao, detalheMudanca } from '../src/painel/processo.js';

afterAll(fecharBancos);

describe('mensagens da administração ao solicitante', () => {
  it('mostra complementações e observações públicas, nunca a observação interna', async () => {
    const org = await novaOrganizacao();
    await criarLicenca(bancos.plataforma, { organizacaoId: org.id, tipo: 'especial', modulos: ['portal_morador', 'cadastro_basico'], validaDe: '2020-01-01' });
    await definirModulo(bancos.plataforma, org.id, 'portal_morador', true);
    await definirModulo(bancos.plataforma, org.id, 'cadastro_basico', true);
    const ctx = { organizacaoId: org.id, usuarioId: org.admin.id };
    const prot = await pedidoConfirmado(bancos.app, org, { nome: 'Pessoa Msg', email: 'msg@teste.invalid', unidade: 'Q6-L1', dataPrevista: '2027-06-01' });
    const id = (await bancos.dono.query('SELECT id FROM servicos.autorizacoes_mudanca WHERE protocolo = $1', [prot])).rows[0].id as string;

    // O administrador de teste tem mudanca.acompanhar; a leitura é pelo e-mail do pedido.
    expect((await meuPedidoMudanca(bancos.app, ctx, 'msg@teste.invalid'))!.mensagens).toEqual([]);
    await registrarObservacao(bancos.app, ctx, id, { interna: 'SEGREDO INTERNO', publica: 'Recebemos seu pedido.' });
    await registrarObservacao(bancos.app, ctx, id, { interna: 'Só interna' });
    await solicitarComplementacao(bancos.app, ctx, id, 'Enviar o contrato de aluguel assinado');

    const p = (await meuPedidoMudanca(bancos.app, ctx, 'msg@teste.invalid'))!;
    expect(p.mensagens.map((m) => [m.tipo, m.texto, m.resolvida]).sort()).toEqual([
      ['complementacao', 'Enviar o contrato de aluguel assinado', false],
      ['observacao', 'Recebemos seu pedido.', false],
    ]);
    expect(JSON.stringify(p)).not.toContain('INTERNO');
    expect(JSON.stringify(p)).not.toContain('Só interna');

    const pend = (await detalheMudanca(bancos.app, ctx, id))!.pendencias[0]!;
    await resolverPendencia(bancos.app, ctx, id, pend.id);
    expect((await meuPedidoMudanca(bancos.app, ctx, 'msg@teste.invalid'))!.mensagens.find((m) => m.tipo === 'complementacao')!.resolvida).toBe(true);
  });
});
