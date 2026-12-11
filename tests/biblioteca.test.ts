import { APROVACAO_EM_DUPLA } from '../src/seguranca/politica.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bancos, fecharBancos, novaOrganizacao, novoUsuario } from './apoio.js';
import { adicionarParticipante } from '../src/identidade/participacoes.js';
import { criarLicenca, definirModulo } from '../src/plataforma/servico.js';
import { ErroAutorizacao, ErroValidacao } from '../src/nucleo/erros.js';
import {
  baixarVersaoPublicada, enviarVersao, listarBiblioteca, publicarVersao,
} from '../src/biblioteca/servico.js';

const app = bancos.app;
const PDF = Buffer.concat([Buffer.from('%PDF-1.4\n'), Buffer.from('conteudo sintetico de teste')]);
const PDF2 = Buffer.concat([Buffer.from('%PDF-1.4\n'), Buffer.from('versao dois sintetica')]);

describe('biblioteca de documentos', () => {
  let org: Awaited<ReturnType<typeof novaOrganizacao>>;
  let outra: Awaited<ReturnType<typeof novaOrganizacao>>;
  let autor: { organizacaoId: string; usuarioId: string };
  let aprovador: { organizacaoId: string; usuarioId: string };
  let morador: { organizacaoId: string; usuarioId: string };
  let outraAdmin: { organizacaoId: string; usuarioId: string };
  let documentoId: string;
  let versao1: string;

  beforeAll(async () => {
    org = await novaOrganizacao();
    outra = await novaOrganizacao();
    for (const o of [org, outra]) {
      await criarLicenca(bancos.plataforma, { organizacaoId: o.id, tipo: 'especial', modulos: ['documentos'], validaDe: '2020-01-01' });
      await definirModulo(bancos.plataforma, o.id, 'documentos', true);
    }
    autor = { organizacaoId: org.id, usuarioId: org.admin.id };
    const a = await novoUsuario('biblioteca-aprovador');
    await adicionarParticipante(app, autor, { email: a.email, papeis: ['administrador'] });
    aprovador = { organizacaoId: org.id, usuarioId: a.id };
    const m = await novoUsuario('biblioteca-morador');
    await adicionarParticipante(app, autor, { email: m.email, papeis: ['morador'] });
    morador = { organizacaoId: org.id, usuarioId: m.id };
    outraAdmin = { organizacaoId: outra.id, usuarioId: outra.admin.id };
  });

  afterAll(async () => {
    await fecharBancos();
  });

  it('recusa arquivo que não seja PDF ou imagem', async () => {
    await expect(
      enviarVersao(app, autor, { categoria: 'obras_engenharia', titulo: 'Teste', nomeArquivo: 'x.html', dados: Buffer.from('<html></html>') }),
    ).rejects.toBeInstanceOf(ErroValidacao);
  });

  it('morador sem permissão não envia nem vê a biblioteca', async () => {
    await expect(
      enviarVersao(app, morador, { categoria: 'obras_engenharia', titulo: 'Teste', nomeArquivo: 'a.pdf', dados: PDF }),
    ).rejects.toBeInstanceOf(ErroAutorizacao);
    await expect(listarBiblioteca(app, morador)).rejects.toBeInstanceOf(ErroAutorizacao);
  });

  it('envia uma versão em rascunho, que não aparece para leitura', async () => {
    const r = await enviarVersao(app, autor, { categoria: 'obras_engenharia', titulo: 'Cronograma de obra', nomeArquivo: 'cronograma.pdf', dados: PDF });
    documentoId = r.documentoId;
    versao1 = r.versaoId;
    expect(r.numero).toBe(1);
    expect(await listarBiblioteca(app, autor)).toHaveLength(0);
    expect(await baixarVersaoPublicada(app, autor, versao1)).toBeNull();
  });

  it.skipIf(!APROVACAO_EM_DUPLA)('quem enviou não pode publicar a própria versão', async () => {
    await expect(publicarVersao(app, autor, versao1)).rejects.toBeInstanceOf(ErroAutorizacao);
  });

  it('outro administrador publica; a versão aparece e o download devolve o conteúdo original', async () => {
    await publicarVersao(app, aprovador, versao1);
    const lista = await listarBiblioteca(app, aprovador, 'obras_engenharia');
    expect(lista).toHaveLength(1);
    expect(lista[0].titulo).toBe('Cronograma de obra');
    const arquivo = await baixarVersaoPublicada(app, aprovador, versao1);
    expect(arquivo?.dados.equals(PDF)).toBe(true);
    expect(arquivo?.tipo).toBe('application/pdf');
  });

  it('nova versão não sobrescreve: após publicar, a anterior vira arquivada e só uma fica publicada', async () => {
    const r = await enviarVersao(app, autor, { documentoId, nomeArquivo: 'cronograma-v2.pdf', dados: PDF2 });
    expect(r.numero).toBe(2);
    await publicarVersao(app, aprovador, r.versaoId);
    const lista = await listarBiblioteca(app, aprovador);
    expect(lista).toHaveLength(1);
    expect(lista[0].versao_id).toBe(r.versaoId);
    expect(await baixarVersaoPublicada(app, aprovador, versao1)).toBeNull();
    const atual = await baixarVersaoPublicada(app, aprovador, r.versaoId);
    expect(atual?.dados.equals(PDF2)).toBe(true);
  });

  it('isolamento: outra organização não vê nem baixa os documentos', async () => {
    expect(await listarBiblioteca(app, outraAdmin)).toHaveLength(0);
    expect(await baixarVersaoPublicada(app, outraAdmin, versao1)).toBeNull();
    await expect(
      enviarVersao(app, outraAdmin, { documentoId, nomeArquivo: 'x.pdf', dados: PDF }),
    ).rejects.toBeInstanceOf(ErroValidacao);
  });
});
