import { afterAll, describe, expect, it } from 'vitest';
import { bancos, fecharBancos, novaOrganizacao, novoUsuario } from './apoio.js';
import { adicionarParticipante } from '../src/identidade/participacoes.js';
import { criarLicenca, definirModulo } from '../src/plataforma/servico.js';
import { baixarVersaoAdministracao, baixarVersaoPublicada, enviarVersao, publicarVersao } from '../src/biblioteca/servico.js';
import { modoDaUrl, respostaArquivo } from '../src/site/resposta_arquivo.js';
import { gerarPdfTexto } from '../src/servicos/pdf.js';

afterAll(fecharBancos);

describe('visualizador interno de documentos', () => {
  it('visualizar abre no navegador, sem download automático e sem cache; baixar força o download', async () => {
    expect(modoDaUrl(new Request('http://x/doc?modo=visualizar'))).toBe('visualizar');
    expect(modoDaUrl(new Request('http://x/doc'))).toBe('baixar');
    const pdf = gerarPdfTexto(['Teste']);
    const ver = respostaArquivo({ nome: 'Ata "março".pdf', tipo: 'application/pdf', dados: pdf }, 'visualizar');
    expect(ver.headers.get('Content-Disposition')).toMatch(/^inline; filename="Ata _março_.pdf"/);
    expect(ver.headers.get('Cache-Control')).toBe('private, no-store');
    expect(ver.headers.get('X-Content-Type-Options')).toBe('nosniff');
    expect(Buffer.from(await ver.arrayBuffer()).equals(pdf)).toBe(true);
    expect(respostaArquivo({ nome: 'a.pdf', tipo: 'application/pdf', dados: pdf }, 'baixar').headers.get('Content-Disposition')).toMatch(/^attachment;/);
  });

  it('registra visualização e download separadamente e respeita acesso e versão', async () => {
    const org = await novaOrganizacao();
    await criarLicenca(bancos.plataforma, { organizacaoId: org.id, tipo: 'especial', modulos: ['documentos'], validaDe: '2020-01-01' });
    await definirModulo(bancos.plataforma, org.id, 'documentos', true);
    const ctx = { organizacaoId: org.id, usuarioId: org.admin.id };
    const r = await enviarVersao(bancos.app, ctx, { categoria: 'atas', titulo: 'Ata de dezembro', nomeArquivo: 'ata.pdf', dados: gerarPdfTexto(['Ata']) });

    // Rascunho: só a administração vê, e o acesso é auditado como visualização.
    expect(await baixarVersaoPublicada(bancos.app, ctx, r.versaoId, 'visualizar')).toBeNull();
    expect(await baixarVersaoAdministracao(bancos.app, ctx, r.versaoId, 'visualizar')).not.toBeNull();
    await publicarVersao(bancos.app, ctx, r.versaoId);
    expect(await baixarVersaoPublicada(bancos.app, ctx, r.versaoId, 'visualizar')).not.toBeNull();
    expect(await baixarVersaoPublicada(bancos.app, ctx, r.versaoId)).not.toBeNull();

    const aud = await bancos.dono.query(`SELECT acao FROM auditoria.eventos WHERE organizacao_id = $1 AND alvo_id = $2 ORDER BY criado_em`, [org.id, r.versaoId]);
    expect(aud.rows.map((l) => l.acao)).toEqual(expect.arrayContaining(['biblioteca_versao_visualizada_admin', 'biblioteca_versao_visualizada', 'biblioteca_versao_baixada']));

    // Outra organização não acessa; conta sem a categoria liberada também não.
    const outra = await novaOrganizacao();
    await criarLicenca(bancos.plataforma, { organizacaoId: outra.id, tipo: 'especial', modulos: ['documentos'], validaDe: '2020-01-01' });
    await definirModulo(bancos.plataforma, outra.id, 'documentos', true);
    expect(await baixarVersaoPublicada(bancos.app, { organizacaoId: outra.id, usuarioId: outra.admin.id }, r.versaoId, 'visualizar')).toBeNull();
    const m = await novoUsuario('morador');
    await adicionarParticipante(bancos.app, ctx, { email: m.email, papeis: ['morador'] });
    const doMorador = await baixarVersaoPublicada(bancos.app, { organizacaoId: org.id, usuarioId: m.id }, r.versaoId, 'visualizar').catch(() => null);
    expect(doMorador).toBeNull(); // "Atas" não está liberada ao perfil morador por padrão
  });
});

import { registrarAcessoDocumento } from '../src/auditoria/acesso_documento.js';

describe('registro comum de acesso a documentos', () => {
  it('grava visualização e download com a organização e a pessoa', async () => {
    const org = await novaOrganizacao();
    const ctx = { organizacaoId: org.id, usuarioId: org.admin.id };
    await registrarAcessoDocumento(bancos.app, ctx, { alvoTipo: 'regulamento', alvoId: 'areas_comuns', modo: 'visualizar' });
    await registrarAcessoDocumento(bancos.app, ctx, { alvoTipo: 'regulamento', alvoId: 'areas_comuns', modo: 'baixar' });
    const r = await bancos.dono.query(`SELECT acao, usuario_id FROM auditoria.eventos WHERE organizacao_id = $1 AND alvo_tipo = 'regulamento' ORDER BY criado_em`, [org.id]);
    expect(r.rows).toEqual([{ acao: 'documento_visualizado', usuario_id: org.admin.id }, { acao: 'documento_baixado', usuario_id: org.admin.id }]);
  });
});
