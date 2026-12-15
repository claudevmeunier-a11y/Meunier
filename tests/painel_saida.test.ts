import { afterAll, describe, expect, it } from 'vitest';
import { bancos, fecharBancos, novaOrganizacao, novoUsuario } from './apoio.js';
import { adicionarParticipante } from '../src/identidade/participacoes.js';
import { criarLicenca, definirModulo } from '../src/plataforma/servico.js';
import { criarUnidade, vincularPessoa } from '../src/cadastro/servico.js';
import { registrarComunicadoSaida, decidirComunicadoSaida } from '../src/servicos/servico.js';
import { definirResponsavelSaida, detalheSaida, registrarObservacaoSaida, registrarSaidaPelaAdministracao, vinculosAtivosDaUnidade } from '../src/painel/saida.js';
import { painelAdministrativo } from '../src/painel/administrativo.js';
import { listarSolicitacoes } from '../src/painel/solicitacoes.js';
import { notificacoesAdministracao } from '../src/painel/notificacoes.js';
import { hojeSaoPaulo, somarDias } from '../src/painel/datas.js';

afterAll(fecharBancos);

async function cenario() {
  const org = await novaOrganizacao();
  await criarLicenca(bancos.plataforma, { organizacaoId: org.id, tipo: 'especial', modulos: ['portal_morador', 'cadastro_basico'], validaDe: '2020-01-01' });
  await definirModulo(bancos.plataforma, org.id, 'portal_morador', true);
  await definirModulo(bancos.plataforma, org.id, 'cadastro_basico', true);
  const ctx = { organizacaoId: org.id, usuarioId: org.admin.id };
  const unidadeId = await criarUnidade(bancos.app, ctx, { identificador: 'Q20-L01', tipo: 'casa' });
  const morador = await novoUsuario('morador');
  await adicionarParticipante(bancos.app, ctx, { email: morador.email, papeis: ['morador'] });
  await vincularPessoa(bancos.app, ctx, { unidadeId, email: morador.email, tipo: 'locatario' });
  return { org, ctx, morador, unidadeId };
}

describe('comunicado de saída: atendimento', () => {
  it('detalhe, responsável, observação, indicadores e notificação', async () => {
    const { org, ctx, morador } = await cenario();
    const hoje = hojeSaoPaulo();
    const vinc = (await bancos.dono.query('SELECT id FROM cadastro.vinculos WHERE organizacao_id = $1 AND usuario_id = $2', [org.id, morador.id])).rows[0].id;
    const prot = await registrarComunicadoSaida(bancos.app, { organizacaoId: org.id, usuarioId: morador.id }, { vinculoId: vinc, dataSaida: somarDias(hoje, 10) });
    const id = (await bancos.dono.query('SELECT id FROM servicos.comunicados_saida WHERE protocolo = $1', [prot])).rows[0].id as string;

    let d = (await detalheSaida(bancos.app, ctx, id))!;
    expect(d).toMatchObject({ protocolo: prot, vinculo: 'Inquilino', unidade: 'Q20-L01', origem: { tipo: 'portal' }, responsavel: null });
    expect((await painelAdministrativo(bancos.app, ctx, hoje)).indicadores).toMatchObject({ novas: 1, emAnalise: 0 });

    const colega = await novoUsuario('colega');
    await adicionarParticipante(bancos.app, ctx, { email: colega.email, papeis: ['administrador'] });
    await definirResponsavelSaida(bancos.app, ctx, id, 'assumir');
    await expect(definirResponsavelSaida(bancos.app, { organizacaoId: org.id, usuarioId: colega.id }, id, 'assumir')).rejects.toThrow('já tem responsável');
    await definirResponsavelSaida(bancos.app, ctx, id, 'atribuir', colega.id);
    expect((await notificacoesAdministracao(bancos.app, { organizacaoId: org.id, usuarioId: colega.id }, hoje)).find((n) => n.titulo === 'Solicitação atribuída a você')?.href).toBe(`/admin/servicos/saida/${id}`);
    expect((await listarSolicitacoes(bancos.app, { organizacaoId: org.id, usuarioId: colega.id }, { filtro: 'minhas' }, hoje)).itens.map((i) => i.protocolo)).toEqual([prot]);
    expect((await painelAdministrativo(bancos.app, ctx, hoje)).indicadores).toMatchObject({ novas: 0, emAnalise: 1 });

    await registrarObservacaoSaida(bancos.app, ctx, id, { interna: 'Conferir chaves', publica: 'Entregue as chaves na portaria.' });
    d = (await detalheSaida(bancos.app, ctx, id))!;
    expect(d.historico.map((h) => h.acao)).toEqual(['Comunicado enviado pelo morador', 'Atendimento assumido', expect.stringMatching(/^Atendimento atribuído a /), 'Observação registrada']);

    await decidirComunicadoSaida(bancos.app, ctx, id, 'validado');
    await expect(registrarObservacaoSaida(bancos.app, ctx, id, { interna: 'x' })).rejects.toThrow('já foi decidido');
    expect((await detalheSaida(bancos.app, ctx, id))!.historico.at(-1)!.acao).toBe('Saída validada');
    const aud = await bancos.dono.query(`SELECT acao FROM auditoria.eventos WHERE organizacao_id = $1 AND alvo_id = $2 ORDER BY criado_em`, [org.id, id]);
    expect(aud.rows.map((r) => r.acao)).toEqual(['comunicado_saida_registrado', 'comunicado_saida_assumido', 'comunicado_saida_atribuido', 'comunicado_saida_observacao', 'comunicado_saida_validado']);
  });

  it('administração registra a saída em nome do morador, sem duplicar, e a validação segue a mesma regra', async () => {
    const { org, ctx, morador } = await cenario();
    const hoje = hojeSaoPaulo();
    const vinculos = await vinculosAtivosDaUnidade(bancos.app, ctx, 'q20-l01');
    expect(vinculos).toHaveLength(1);
    await expect(registrarSaidaPelaAdministracao(bancos.app, ctx, { vinculoId: vinculos[0]!.id, dataSaida: somarDias(hoje, -1) })).rejects.toThrow('passado');
    // Saída no mesmo dia do vínculo criado: depende do fuso de São Paulo (antes falhava depois das 21h).
    const r = await registrarSaidaPelaAdministracao(bancos.app, ctx, { vinculoId: vinculos[0]!.id, dataSaida: hoje });
    await expect(registrarSaidaPelaAdministracao(bancos.app, ctx, { vinculoId: vinculos[0]!.id, dataSaida: somarDias(hoje, 2) })).rejects.toThrow('Já existe');
    const linha = (await bancos.dono.query('SELECT usuario_id, origem, aberto_por FROM servicos.comunicados_saida WHERE id = $1', [r.id])).rows[0];
    expect(linha).toEqual({ usuario_id: morador.id, origem: 'administracao', aberto_por: org.admin.id });
    expect((await detalheSaida(bancos.app, ctx, r.id))!.historico[0]!.acao).toBe('Comunicado registrado pela administração em nome do morador');

    await decidirComunicadoSaida(bancos.app, ctx, r.id, 'validado');
    expect((await bancos.dono.query('SELECT fim IS NOT NULL AS encerrado FROM cadastro.vinculos WHERE id = $1', [vinculos[0]!.id])).rows[0].encerrado).toBe(true);
    expect(await vinculosAtivosDaUnidade(bancos.app, ctx, 'Q20-L01')).toEqual([]);

    const outra = await novaOrganizacao();
    await criarLicenca(bancos.plataforma, { organizacaoId: outra.id, tipo: 'especial', modulos: ['portal_morador', 'cadastro_basico'], validaDe: '2020-01-01' });
    await definirModulo(bancos.plataforma, outra.id, 'portal_morador', true);
    await definirModulo(bancos.plataforma, outra.id, 'cadastro_basico', true);
    expect(await detalheSaida(bancos.app, { organizacaoId: outra.id, usuarioId: outra.admin.id }, r.id)).toBeNull();
    await expect(registrarSaidaPelaAdministracao(bancos.app, { organizacaoId: org.id, usuarioId: morador.id }, { vinculoId: vinculos[0]!.id, dataSaida: hoje })).rejects.toThrow('servicos.decidir');
  });
});
