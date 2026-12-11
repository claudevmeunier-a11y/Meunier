import { APROVACAO_EM_DUPLA } from '../src/seguranca/politica.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bancos, fecharBancos, novaOrganizacao, novoUsuario } from './apoio.js';
import { adicionarParticipante } from '../src/identidade/participacoes.js';
import { criarLicenca, definirModulo } from '../src/plataforma/servico.js';
import { ErroAutorizacao, ErroValidacao } from '../src/nucleo/erros.js';
import { criarComunicado, listarPublicados, listarTodos, publicarComunicado } from '../src/comunicacao/servico.js';

const app = bancos.app;

describe('portal do morador e comunicados', () => {
  let org: Awaited<ReturnType<typeof novaOrganizacao>>;
  let outra: Awaited<ReturnType<typeof novaOrganizacao>>;
  let admin: { organizacaoId: string; usuarioId: string };
  let morador: { organizacaoId: string; usuarioId: string };
  let semModulo: Awaited<ReturnType<typeof novaOrganizacao>>;

  beforeAll(async () => {
    org = await novaOrganizacao();
    outra = await novaOrganizacao();
    semModulo = await novaOrganizacao();
    for (const o of [org, outra]) {
      await criarLicenca(bancos.plataforma, { organizacaoId: o.id, tipo: 'especial', modulos: ['portal_morador'], validaDe: '2020-01-01' });
      await definirModulo(bancos.plataforma, o.id, 'portal_morador', true);
    }
    admin = { organizacaoId: org.id, usuarioId: org.admin.id };
    const m = await novoUsuario('morador');
    await adicionarParticipante(app, admin, { email: m.email, papeis: ['morador'] });
    morador = { organizacaoId: org.id, usuarioId: m.id };
  });
  afterAll(fecharBancos);

  it('morador não lê comunicados não publicados', async () => {
    await criarComunicado(app, admin, { titulo: 'Rascunho', corpo: 'Ainda não publicado' });
    expect(await listarPublicados(app, morador)).toEqual([]);
  });

  it.skipIf(!APROVACAO_EM_DUPLA)('o autor não publica o próprio comunicado', async () => {
    const id = await criarComunicado(app, admin, { titulo: 'Água', corpo: 'Manutenção na quinta' });
    await expect(publicarComunicado(app, admin, id)).rejects.toBeInstanceOf(ErroAutorizacao);
  });

  it('outro administrador publica e o morador passa a ler', async () => {
    const outro = await novoUsuario('publicador');
    await adicionarParticipante(app, admin, { email: outro.email, papeis: ['administrador'] });
    const ctxOutro = { organizacaoId: org.id, usuarioId: outro.id };
    const id = await criarComunicado(app, admin, { titulo: 'Portaria', corpo: 'Novo horário da portaria' });
    await publicarComunicado(app, ctxOutro, id);
    const lidos = await listarPublicados(app, morador);
    expect(lidos.map((c) => c.titulo)).toContain('Portaria');
    expect(lidos.every((c) => c.estado === 'publicado')).toBe(true);
  });

  it('publicar só vale para rascunho', async () => {
    const outro = await novoUsuario('publicador2');
    await adicionarParticipante(app, admin, { email: outro.email, papeis: ['administrador'] });
    const id = await criarComunicado(app, admin, { titulo: 'X', corpo: 'Y' });
    await publicarComunicado(app, { organizacaoId: org.id, usuarioId: outro.id }, id);
    await expect(publicarComunicado(app, { organizacaoId: org.id, usuarioId: outro.id }, id)).rejects.toBeInstanceOf(ErroValidacao);
  });

  it('morador não cria nem lista a administração de comunicados', async () => {
    await expect(criarComunicado(app, morador, { titulo: 'T', corpo: 'C' })).rejects.toBeInstanceOf(ErroAutorizacao);
    await expect(listarTodos(app, morador)).rejects.toBeInstanceOf(ErroAutorizacao);
  });

  it('outra organização não vê os comunicados', async () => {
    const m2 = await novoUsuario('outro-morador');
    await adicionarParticipante(app, { organizacaoId: outra.id, usuarioId: outra.admin.id }, { email: m2.email, papeis: ['morador'] });
    expect(await listarPublicados(app, { organizacaoId: outra.id, usuarioId: m2.id })).toEqual([]);
  });

  it('sem o módulo portal_morador ativo, o morador não lê', async () => {
    const m3 = await novoUsuario('sem-modulo');
    await adicionarParticipante(app, { organizacaoId: semModulo.id, usuarioId: semModulo.admin.id }, { email: m3.email, papeis: ['morador'] });
    await expect(listarPublicados(app, { organizacaoId: semModulo.id, usuarioId: m3.id })).rejects.toBeInstanceOf(ErroAutorizacao);
  });

  it('recusa título vazio', async () => {
    await expect(criarComunicado(app, admin, { titulo: '  ', corpo: 'x' })).rejects.toBeInstanceOf(ErroValidacao);
  });
});
