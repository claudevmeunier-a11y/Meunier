import { afterAll, describe, expect, it } from 'vitest';
import { bancos, fecharBancos, novaOrganizacao, novoUsuario } from './apoio.js';
import { CPF_TESTE } from './apoio_mudanca.js';
import { adicionarParticipante } from '../src/identidade/participacoes.js';
import { criarLicenca, definirModulo } from '../src/plataforma/servico.js';
import { solicitarAutorizacaoMudanca } from '../src/servicos/servico.js';
import { detalheMudanca } from '../src/painel/processo.js';

afterAll(fecharBancos);

async function orgComModulos() {
  const o = await novaOrganizacao();
  await criarLicenca(bancos.plataforma, { organizacaoId: o.id, tipo: 'especial', modulos: ['portal_morador', 'cadastro_basico'], validaDe: '2020-01-01' });
  await definirModulo(bancos.plataforma, o.id, 'portal_morador', true);
  await definirModulo(bancos.plataforma, o.id, 'cadastro_basico', true);
  return o;
}

const pedido = { nome: 'Pessoa Balcão', email: 'balcao@teste.invalid', unidade: 'Q5-L5', dataPrevista: '2027-05-01', cpf: CPF_TESTE, condicao: 'inquilino' as const };

describe('nova solicitação aberta pela administração', () => {
  it('registra a origem e quem abriu, envia o código ao solicitante e audita', async () => {
    const org = await orgComModulos();
    const ctx = { organizacaoId: org.id, usuarioId: org.admin.id };
    let enviadoPara = '';
    const prot = await solicitarAutorizacaoMudanca(bancos.app, org.id, pedido, async (email) => { enviadoPara = email; }, org.admin.id);
    expect(enviadoPara).toBe('balcao@teste.invalid');
    const linha = (await bancos.dono.query('SELECT id, origem, aberto_por, estado FROM servicos.autorizacoes_mudanca WHERE protocolo = $1', [prot])).rows[0];
    expect(linha).toMatchObject({ origem: 'administracao', aberto_por: org.admin.id, estado: 'aberta' });
    const d = (await detalheMudanca(bancos.app, ctx, linha.id))!;
    expect(d.origem.tipo).toBe('administracao');
    expect(d.historico[0]!.acao).toBe('Pedido registrado pela administração em nome do solicitante');
    const aud = await bancos.dono.query(`SELECT usuario_id, dados FROM auditoria.eventos WHERE organizacao_id = $1 AND acao = 'autorizacao_mudanca_solicitada' AND alvo_id = $2`, [org.id, prot]);
    expect(aud.rows[0]).toMatchObject({ usuario_id: org.admin.id, dados: { origem: 'administracao' } });

    // O pedido público continua igual, com origem portal.
    const pub = await solicitarAutorizacaoMudanca(bancos.app, org.id, { ...pedido, email: 'site@teste.invalid' }, async () => {});
    expect((await bancos.dono.query('SELECT origem, aberto_por FROM servicos.autorizacoes_mudanca WHERE protocolo = $1', [pub])).rows[0]).toEqual({ origem: 'portal', aberto_por: null });
  });

  it('exige servicos.decidir e não registra nada sem permissão', async () => {
    const org = await orgComModulos();
    const m = await novoUsuario('morador');
    await adicionarParticipante(bancos.app, { organizacaoId: org.id, usuarioId: org.admin.id }, { email: m.email, papeis: ['morador'] });
    let enviado = false;
    await expect(solicitarAutorizacaoMudanca(bancos.app, org.id, pedido, async () => { enviado = true; }, m.id)).rejects.toThrow('servicos.decidir');
    expect(enviado).toBe(false);
    expect((await bancos.dono.query('SELECT count(*)::int AS n FROM servicos.autorizacoes_mudanca WHERE organizacao_id = $1', [org.id])).rows[0].n).toBe(0);
    const outra = await orgComModulos();
    await expect(solicitarAutorizacaoMudanca(bancos.app, org.id, pedido, async () => {}, outra.admin.id)).rejects.toThrow('servicos.decidir');
  });
});
