import { afterAll, describe, expect, it } from 'vitest';
import { bancos, fecharBancos, novaOrganizacao, novoUsuario } from './apoio.js';
import { pedidoConfirmado } from './apoio_mudanca.js';
import { adicionarParticipante } from '../src/identidade/participacoes.js';
import { criarLicenca, definirModulo } from '../src/plataforma/servico.js';
import { decidirAutorizacaoMudanca } from '../src/servicos/servico.js';
import { marcarLidasAdministracao, notificacoesAdministracao } from '../src/painel/notificacoes.js';
import { definirPrazo } from '../src/painel/prazos.js';
import { hojeSaoPaulo, somarDias } from '../src/painel/datas.js';

afterAll(fecharBancos);

async function orgComModulos() {
  const o = await novaOrganizacao();
  await criarLicenca(bancos.plataforma, { organizacaoId: o.id, tipo: 'especial', modulos: ['portal_morador', 'cadastro_basico'], validaDe: '2020-01-01' });
  await definirModulo(bancos.plataforma, o.id, 'portal_morador', true);
  await definirModulo(bancos.plataforma, o.id, 'cadastro_basico', true);
  return o;
}

describe('central de notificações da administração', () => {
  it('gera notificações dos fatos, sem duplicar, e marca como lidas por pessoa', async () => {
    const org = await orgComModulos();
    const ctx = { organizacaoId: org.id, usuarioId: org.admin.id };
    const hoje = hojeSaoPaulo();
    const prot = await pedidoConfirmado(bancos.app, org, { nome: 'Pessoa Notif', email: 'notif@teste.invalid', unidade: 'Q7-L1', dataPrevista: '2027-03-01' });
    const autor = await novoUsuario('autor');
    await bancos.dono.query(
      `INSERT INTO servicos.eventos_associacao (organizacao_id, titulo, tipo, data, criado_por) VALUES ($1, 'Assembleia', 'outro', $2, $3)`,
      [org.id, somarDias(hoje, 5), autor.id],
    );

    let lista = await notificacoesAdministracao(bancos.app, ctx, hoje);
    expect(lista.map((n) => n.titulo).sort()).toEqual(['Nova solicitação recebida', 'Novo compromisso na agenda']);
    expect(lista.every((n) => !n.lida)).toBe(true);
    expect(new Set(lista.map((n) => n.chave)).size).toBe(lista.length);

    await definirPrazo(bancos.app, ctx, 'mudanca', 1);
    expect((await notificacoesAdministracao(bancos.app, ctx, hoje)).some((n) => n.titulo === 'Prazo vence amanhã')).toBe(true);
    expect((await notificacoesAdministracao(bancos.app, ctx, somarDias(hoje, 3))).some((n) => n.titulo === 'Prazo vencido')).toBe(true);

    const nova = lista.find((n) => n.titulo === 'Nova solicitação recebida')!;
    await marcarLidasAdministracao(bancos.app, ctx, [nova.chave, nova.chave, 'comunicado:x', 'adm:../hack']);
    lista = await notificacoesAdministracao(bancos.app, ctx, hoje);
    expect(lista.find((n) => n.chave === nova.chave)!.lida).toBe(true);
    expect((await bancos.dono.query(`SELECT count(*)::int AS n FROM comunicacao.notificacoes_lidas WHERE usuario_id = $1`, [org.admin.id])).rows[0].n).toBe(1);

    // Outra pessoa da equipe ainda vê como não lida.
    const colega = await novoUsuario('colega');
    await adicionarParticipante(bancos.app, ctx, { email: colega.email, papeis: ['administrador'] });
    const doColega = await notificacoesAdministracao(bancos.app, { organizacaoId: org.id, usuarioId: colega.id }, hoje);
    expect(doColega.find((n) => n.chave === nova.chave)?.lida).toBe(false);

    // Decidido o pedido, as notificações dele somem.
    const id = (await bancos.dono.query('SELECT id FROM servicos.autorizacoes_mudanca WHERE protocolo = $1', [prot])).rows[0].id;
    await decidirAutorizacaoMudanca(bancos.app, ctx, id, 'recusada', 'Teste');
    expect((await notificacoesAdministracao(bancos.app, ctx, hoje)).some((n) => n.chave.includes(id))).toBe(false);
  });

  it('respeita permissões e organização', async () => {
    const org = await orgComModulos();
    await pedidoConfirmado(bancos.app, org, { nome: 'Pessoa Iso', email: 'iso2@teste.invalid', unidade: 'Q7-L2', dataPrevista: '2027-03-01' });
    const outra = await orgComModulos();
    expect(await notificacoesAdministracao(bancos.app, { organizacaoId: outra.id, usuarioId: outra.admin.id }, hojeSaoPaulo())).toEqual([]);
    const m = await novoUsuario('morador');
    await adicionarParticipante(bancos.app, { organizacaoId: org.id, usuarioId: org.admin.id }, { email: m.email, papeis: ['morador'] });
    const ctxM = { organizacaoId: org.id, usuarioId: m.id };
    expect((await notificacoesAdministracao(bancos.app, ctxM, hojeSaoPaulo())).some((n) => n.titulo === 'Nova solicitação recebida')).toBe(false);
  });
});
