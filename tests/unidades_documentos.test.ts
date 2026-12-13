import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bancos, fecharBancos, novaOrganizacao, novoUsuario } from './apoio.js';
import { adicionarParticipante } from '../src/identidade/participacoes.js';
import { criarLicenca, definirModulo } from '../src/plataforma/servico.js';
import { criarUnidade, vincularPessoa } from '../src/cadastro/servico.js';
import { confirmarImportacao } from '../src/cadastro/importacao.js';
import { anexarDocumentoUnidade, baixarDocumentoUnidade, listarDocumentosUnidade } from '../src/cadastro/documentos_unidade.js';
import { ErroAutorizacao, ErroValidacao } from '../src/nucleo/erros.js';

const app = bancos.app;
const PDF = Buffer.concat([Buffer.from('%PDF-1.4\n'), Buffer.from('documento sintetico de teste')]);

describe('unidades: importação com empreendimento e situação', () => {
  let org: Awaited<ReturnType<typeof novaOrganizacao>>;
  let admin: { organizacaoId: string; usuarioId: string };

  beforeAll(async () => {
    org = await novaOrganizacao();
    await criarLicenca(bancos.plataforma, { organizacaoId: org.id, tipo: 'especial', modulos: ['cadastro_basico'], validaDe: '2020-01-01' });
    await definirModulo(bancos.plataforma, org.id, 'cadastro_basico', true);
    admin = { organizacaoId: org.id, usuarioId: org.admin.id };
  });

  it('importa quadra, lote, empreendimento e situação', async () => {
    const csv = [
      'identificador;tipo;agrupamento;numero;logradouro;empreendimento;situacao',
      'A-1;lote;A;29;Rua Exemplo;Empreendimento Teste I;Unidade habitada',
      'A-2;lote;A;;Rua Exemplo;Empreendimento Teste I;',
    ].join('\n');
    const r = await confirmarImportacao(app, admin, csv);
    expect(r).toEqual({ importadas: 2, ignoradas: 0 });
    const linhas = (await bancos.dono.query(
      "SELECT identificador, empreendimento, situacao FROM cadastro.unidades WHERE organizacao_id = $1 ORDER BY identificador",
      [org.id],
    )).rows;
    expect(linhas).toEqual([
      { identificador: 'A-1', empreendimento: 'Empreendimento Teste I', situacao: 'Unidade habitada' },
      { identificador: 'A-2', empreendimento: 'Empreendimento Teste I', situacao: null },
    ]);
  });
});

describe('documentos por setor da unidade', () => {
  let org: Awaited<ReturnType<typeof novaOrganizacao>>;
  let outra: Awaited<ReturnType<typeof novaOrganizacao>>;
  let admin: { organizacaoId: string; usuarioId: string };
  let morador: { organizacaoId: string; usuarioId: string };
  let outraAdmin: { organizacaoId: string; usuarioId: string };
  let unidadeId: string;
  let docId: string;

  beforeAll(async () => {
    org = await novaOrganizacao();
    outra = await novaOrganizacao();
    for (const o of [org, outra]) {
      await criarLicenca(bancos.plataforma, { organizacaoId: o.id, tipo: 'especial', modulos: ['cadastro_basico'], validaDe: '2020-01-01' });
      await definirModulo(bancos.plataforma, o.id, 'cadastro_basico', true);
    }
    admin = { organizacaoId: org.id, usuarioId: org.admin.id };
    outraAdmin = { organizacaoId: outra.id, usuarioId: outra.admin.id };
    const m = await novoUsuario('unidade-morador');
    await adicionarParticipante(app, admin, { email: m.email, papeis: ['morador'] });
    morador = { organizacaoId: org.id, usuarioId: m.id };
    unidadeId = await criarUnidade(app, admin, { identificador: 'B-1', tipo: 'lote' });
  });

  afterAll(async () => {
    await fecharBancos();
  });

  it('administrador anexa no setor jurídico e lista o documento', async () => {
    docId = await anexarDocumentoUnidade(app, admin, { unidadeId, setor: 'juridico', nomeArquivo: 'parecer.pdf', dados: PDF });
    const lista = await listarDocumentosUnidade(app, admin, unidadeId);
    expect(lista.map((d) => d.id)).toContain(docId);
    const arquivo = await baixarDocumentoUnidade(app, admin, docId);
    expect(arquivo?.dados.equals(PDF)).toBe(true);
  });

  it('morador sem permissão não anexa nem vê documentos de setor', async () => {
    await expect(anexarDocumentoUnidade(app, morador, { unidadeId, setor: 'obras', nomeArquivo: 'x.pdf', dados: PDF }))
      .rejects.toBeInstanceOf(ErroAutorizacao);
    expect(await listarDocumentosUnidade(app, morador, unidadeId)).toHaveLength(0);
    await expect(baixarDocumentoUnidade(app, morador, docId)).rejects.toBeInstanceOf(ErroAutorizacao);
  });

  it('recusa setor inválido e arquivo que não é PDF ou imagem', async () => {
    await expect(anexarDocumentoUnidade(app, admin, { unidadeId, setor: 'financeiro', nomeArquivo: 'x.pdf', dados: PDF }))
      .rejects.toBeInstanceOf(ErroValidacao);
    await expect(anexarDocumentoUnidade(app, admin, { unidadeId, setor: 'obras', nomeArquivo: 'x.html', dados: Buffer.from('<html></html>') }))
      .rejects.toBeInstanceOf(ErroValidacao);
  });

  it('isolamento: outra organização não vê a unidade nem o documento', async () => {
    expect(await listarDocumentosUnidade(app, outraAdmin, unidadeId)).toHaveLength(0);
    expect(await baixarDocumentoUnidade(app, outraAdmin, docId)).toBeNull();
    await expect(anexarDocumentoUnidade(app, outraAdmin, { unidadeId, setor: 'obras', nomeArquivo: 'x.pdf', dados: PDF }))
      .rejects.toBeInstanceOf(ErroValidacao);
  });
  it('documento do setor de obras: só o responsável marcado no cadastro vê e baixa', async () => {
    const obras = await anexarDocumentoUnidade(app, admin, { unidadeId, setor: 'obras', nomeArquivo: 'projeto.pdf', dados: PDF });
    const resp = await novoUsuario('unidade-responsavel');
    await adicionarParticipante(app, admin, { email: resp.email, papeis: ['morador'] });
    await vincularPessoa(app, admin, { unidadeId, email: resp.email, tipo: 'morador', responsavel: true });
    await vincularPessoa(app, admin, { unidadeId, email: morador.usuarioId ? (await bancos.dono.query('SELECT email FROM identidade.usuarios WHERE id = $1', [morador.usuarioId])).rows[0].email : '', tipo: 'morador' });
    const ctxResp = { organizacaoId: org.id, usuarioId: resp.id };
    expect((await listarDocumentosUnidade(app, ctxResp, unidadeId)).map((d) => d.id)).toContain(obras);
    expect((await baixarDocumentoUnidade(app, ctxResp, obras))?.dados.equals(PDF)).toBe(true);
    expect((await listarDocumentosUnidade(app, morador, unidadeId)).map((d) => d.id)).not.toContain(obras);
    await expect(baixarDocumentoUnidade(app, morador, obras)).rejects.toBeInstanceOf(ErroAutorizacao);
  });
});
