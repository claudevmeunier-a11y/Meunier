import { afterAll, describe, expect, it } from 'vitest';
import { bancos, fecharBancos, novaOrganizacao, novoUsuario } from './apoio.js';
import { CPF_TESTE, pedidoConfirmado } from './apoio_mudanca.js';
import { adicionarParticipante } from '../src/identidade/participacoes.js';
import { criarLicenca, definirModulo } from '../src/plataforma/servico.js';
import { decidirAutorizacaoMudanca, solicitarAutorizacaoMudanca } from '../src/servicos/servico.js';
import { filtroValido, listarSolicitacoes, tipoValido } from '../src/painel/solicitacoes.js';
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

describe('lista de solicitações', () => {
  it('valida filtros e tipos', () => {
    expect(filtroValido('xyz')).toBe('abertas');
    expect(filtroValido('vencidas')).toBe('vencidas');
    expect(tipoValido('saida')).toBe('saida');
    expect(tipoValido('DROP')).toBeNull();
  });

  it('filtra por situação, prazo, tipo e termo, com isolamento e permissão', async () => {
    const org = await orgComModulos();
    const ctx = { organizacaoId: org.id, usuarioId: org.admin.id };
    const hoje = hojeSaoPaulo();
    const nova = await solicitarAutorizacaoMudanca(bancos.app, org.id, { nome: 'Pessoa Nova', email: 'n@teste.invalid', unidade: 'Q9-L1', dataPrevista: '2027-03-01', cpf: CPF_TESTE, condicao: 'inquilino' }, async () => {});
    const analise = await pedidoConfirmado(bancos.app, org, { nome: 'Pessoa Analise', email: 'a@teste.invalid', unidade: 'Q9-L2', dataPrevista: '2027-03-02' });
    const recusa = await pedidoConfirmado(bancos.app, org, { nome: 'Pessoa Recusa', email: 'r@teste.invalid', unidade: 'Q9-L3', dataPrevista: '2027-03-03' });
    const idRecusa = (await bancos.dono.query('SELECT id FROM servicos.autorizacoes_mudanca WHERE protocolo = $1', [recusa])).rows[0].id;
    await decidirAutorizacaoMudanca(bancos.app, ctx, idRecusa, 'recusada', 'Teste');

    const prot = async (filtro: string, extra: { tipo?: string; termo?: string } = {}, dia = hoje) =>
      (await listarSolicitacoes(bancos.app, ctx, { filtro, ...extra }, dia)).itens.map((i) => i.protocolo).sort();

    expect(await prot('abertas')).toEqual([nova, analise].sort());
    expect(await prot('novas')).toEqual([nova]);
    expect(await prot('em_analise')).toEqual([analise]);
    expect(await prot('decididas')).toEqual([recusa]);
    expect(await prot('concluidas_hoje')).toEqual([recusa]);
    expect(await prot('abertas', { termo: 'Q9-L2' })).toEqual([analise]);
    expect(await prot('abertas', { tipo: 'saida' })).toEqual([]);
    expect(await prot('abertas', { termo: '%' })).toEqual([nova, analise].sort()); // termo curto é ignorado

    expect(await prot('vencidas', {}, somarDias(hoje, 10))).toEqual([]); // sem prazo, nada vence
    await definirPrazo(bancos.app, ctx, 'mudanca', 2);
    expect(await prot('vencidas', {}, somarDias(hoje, 10))).toEqual([nova, analise].sort());
    expect(await prot('vencidas')).toEqual([]);

    const vazio = await listarSolicitacoes(bancos.app, ctx, { filtro: 'abertas', pagina: 50 }, hoje);
    expect(vazio).toMatchObject({ itens: [], total: 2, pagina: 50 });

    const outra = await orgComModulos();
    expect((await listarSolicitacoes(bancos.app, { organizacaoId: outra.id, usuarioId: outra.admin.id }, {}, hoje)).total).toBe(0);
    const m = await novoUsuario('morador');
    await adicionarParticipante(bancos.app, ctx, { email: m.email, papeis: ['morador'] });
    await expect(listarSolicitacoes(bancos.app, { organizacaoId: org.id, usuarioId: m.id }, {}, hoje)).rejects.toThrow('servicos.decidir');
  });
});
