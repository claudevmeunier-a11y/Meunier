import { APROVACAO_EM_DUPLA } from '../src/seguranca/politica.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bancos, fecharBancos, novaOrganizacao, novoUsuario } from './apoio.js';
import { adicionarParticipante } from '../src/identidade/participacoes.js';
import { criarPapel } from '../src/identidade/papeis.js';
import { criarLicenca, definirModulo } from '../src/plataforma/servico.js';
import { ErroAutorizacao, ErroValidacao } from '../src/nucleo/erros.js';
import {
  conteudoPublicado, enviarParaRevisao, devolverParaRascunho, historico, publicar, salvarRascunho,
} from '../src/conteudo/servico.js';

const app = bancos.app;

describe('CMS do site: rascunho, revisão, publicação e histórico', () => {
  let org: Awaited<ReturnType<typeof novaOrganizacao>>;
  let outra: Awaited<ReturnType<typeof novaOrganizacao>>;
  let admin: { organizacaoId: string; usuarioId: string };
  let editor: { organizacaoId: string; usuarioId: string };

  beforeAll(async () => {
    org = await novaOrganizacao();
    outra = await novaOrganizacao();
    for (const o of [org, outra]) {
      await criarLicenca(bancos.plataforma, { organizacaoId: o.id, tipo: 'especial', modulos: ['site_publico'], validaDe: '2020-01-01' });
      await definirModulo(bancos.plataforma, o.id, 'site_publico', true);
    }
    admin = { organizacaoId: org.id, usuarioId: org.admin.id };
    await criarPapel(app, admin, { codigo: 'redator', nome: 'Redator', permissoes: ['conteudo.ver', 'conteudo.editar'] });
    const ed = await novoUsuario('redator');
    await adicionarParticipante(app, admin, { email: ed.email, papeis: ['redator'] });
    editor = { organizacaoId: org.id, usuarioId: ed.id };
  });
  afterAll(fecharBancos);

  it('nada é publicado antes da primeira publicação', async () => {
    expect(await conteudoPublicado(app, org.id, 'contato')).toBeNull();
  });

  it('redator cria rascunho e envia para revisão, mas não publica', async () => {
    const v = await salvarRascunho(app, editor, 'contato', { telefone: '(00) 0000-0000' });
    await enviarParaRevisao(app, editor, v.id);
    await expect(publicar(app, editor, v.id)).rejects.toBeInstanceOf(ErroAutorizacao);
    expect(await conteudoPublicado(app, org.id, 'contato')).toBeNull();
  });

  it.skipIf(!APROVACAO_EM_DUPLA)('administrador não publica a própria versão', async () => {
    const v = await salvarRascunho(app, admin, 'endereco', { texto: 'Rua de teste, 1' });
    await enviarParaRevisao(app, admin, v.id);
    await expect(publicar(app, admin, v.id)).rejects.toBeInstanceOf(ErroAutorizacao);
  });

  it('administrador publica a versão do redator e o site passa a mostrá-la', async () => {
    const pendente = (await historico(app, admin, 'contato'))[0];
    await publicar(app, admin, pendente.id);
    expect(await conteudoPublicado(app, org.id, 'contato')).toEqual({ telefone: '(00) 0000-0000' });
  });

  it('nova publicação arquiva a anterior e mantém o histórico', async () => {
    const v1 = await salvarRascunho(app, editor, 'servicos', { itens: ['v1'] });
    await enviarParaRevisao(app, editor, v1.id);
    await publicar(app, admin, v1.id);

    const v2 = await salvarRascunho(app, editor, 'servicos', { itens: ['v2'] });
    await enviarParaRevisao(app, editor, v2.id);
    await publicar(app, admin, v2.id);

    expect(await conteudoPublicado(app, org.id, 'servicos')).toEqual({ itens: ['v2'] });
    const h = await historico(app, admin, 'servicos');
    expect(h.filter((x) => x.estado === 'publicada')).toHaveLength(1);
    expect(h.find((x) => x.id === v1.id)?.estado).toBe('arquivada');
  });

  it('devolver ao rascunho permite ajuste antes de nova revisão', async () => {
    const v = await salvarRascunho(app, editor, 'estrutura', { itens: ['a'] });
    await enviarParaRevisao(app, editor, v.id);
    await devolverParaRascunho(app, admin, v.id);
    await expect(publicar(app, admin, v.id)).rejects.toBeInstanceOf(ErroValidacao);
  });

  it('o novo rascunho substitui o anterior ainda aberto', async () => {
    await salvarRascunho(app, editor, 'apresentacao', { texto: 'um' });
    const dois = await salvarRascunho(app, editor, 'apresentacao', { texto: 'dois' });
    const abertos = (await historico(app, admin, 'apresentacao')).filter((x) => x.estado === 'rascunho');
    expect(abertos.map((x) => x.id)).toEqual([dois.id]);
  });

  it('recusa bloco desconhecido e conteúdo acima do limite', async () => {
    await expect(salvarRascunho(app, editor, 'inexistente', {})).rejects.toBeInstanceOf(ErroValidacao);
    await expect(salvarRascunho(app, editor, 'contato', { t: 'x'.repeat(60_000) })).rejects.toBeInstanceOf(ErroValidacao);
  });

  it('o banco impede revisor igual ao autor, mesmo fora da aplicação', async () => {
    const v = await salvarRascunho(app, editor, 'contato', { telefone: 'x' });
    await expect(
      bancos.dono.query(
        `UPDATE conteudo.versoes SET estado = 'publicada', revisor_id = autor_id, publicado_em = now() WHERE id = $1`,
        [v.id],
      ),
    ).rejects.toThrow();
  });

  it('outra organização não vê o conteúdo publicado', async () => {
    expect(await conteudoPublicado(app, outra.id, 'servicos')).toBeNull();
  });

  it('leitura do histórico exige conteudo.ver', async () => {
    const semPapel = await novoUsuario('semcms');
    await expect(historico(app, { organizacaoId: org.id, usuarioId: semPapel.id }, 'contato')).rejects.toBeInstanceOf(ErroAutorizacao);
  });
});
