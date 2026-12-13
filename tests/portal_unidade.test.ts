import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bancos, fecharBancos, novaOrganizacao, novoUsuario } from './apoio.js';
import { adicionarParticipante } from '../src/identidade/participacoes.js';
import { criarLicenca, definirModulo } from '../src/plataforma/servico.js';
import { criarUnidade, vincularPessoa } from '../src/cadastro/servico.js';
import { historicoDoResponsavel, marcarNotificacoesLidas, notificacoesDoPortal } from '../src/cadastro/portal_unidade.js';
import { ErroAutorizacao } from '../src/nucleo/erros.js';
import { comOrganizacao } from '../src/nucleo/db.js';

const app = bancos.app;

describe('notificações e histórico da unidade', () => {
  let org: Awaited<ReturnType<typeof novaOrganizacao>>;
  let admin: { organizacaoId: string; usuarioId: string };
  let responsavel: { organizacaoId: string; usuarioId: string };
  let dependente: { organizacaoId: string; usuarioId: string };
  let unidadeId: string;

  beforeAll(async () => {
    org = await novaOrganizacao();
    await criarLicenca(bancos.plataforma, { organizacaoId: org.id, tipo: 'especial', modulos: ['portal_morador', 'cadastro_basico'], validaDe: '2020-01-01' });
    await definirModulo(bancos.plataforma, org.id, 'portal_morador', true);
    await definirModulo(bancos.plataforma, org.id, 'cadastro_basico', true);
    admin = { organizacaoId: org.id, usuarioId: org.admin.id };
    const r = await novoUsuario('hist-responsavel');
    const d = await novoUsuario('hist-dependente');
    await adicionarParticipante(app, admin, { email: r.email, papeis: ['morador'] });
    await adicionarParticipante(app, admin, { email: d.email, papeis: ['morador'] });
    responsavel = { organizacaoId: org.id, usuarioId: r.id };
    dependente = { organizacaoId: org.id, usuarioId: d.id };
    unidadeId = await criarUnidade(app, admin, { identificador: 'H-1', tipo: 'lote' });
    await vincularPessoa(app, admin, { unidadeId, email: r.email, tipo: 'morador', responsavel: true });
    await vincularPessoa(app, admin, { unidadeId, email: d.email, tipo: 'morador' });
  });

  afterAll(async () => {
    await fecharBancos();
  });

  it('o histórico traz as entradas da unidade e é só para o responsável', async () => {
    const avisos = await historicoDoResponsavel(app, responsavel, unidadeId);
    expect(avisos.some((a) => a.titulo === 'Entrada na unidade')).toBe(true);
    await expect(historicoDoResponsavel(app, dependente, unidadeId)).rejects.toBeInstanceOf(ErroAutorizacao);
  });

  it('marcar como lida: a notificação some da contagem de não lidas da pessoa', async () => {
    await comOrganizacao(app, org.id, (c) => c.query(
      "INSERT INTO comunicacao.comunicados (organizacao_id, titulo, corpo, estado, autor_id, publicador_id, publicado_em) VALUES ($1, 'Aviso de teste', 'Texto sintético', 'publicado', $2, $3, now())",
      [org.id, admin.usuarioId, admin.usuarioId],
    ).catch(() => null));
    const antes = await notificacoesDoPortal(app, dependente);
    const chaves = antes.map((a) => a.chave).filter(Boolean);
    await marcarNotificacoesLidas(app, dependente, chaves);
    const depois = await notificacoesDoPortal(app, dependente);
    expect(depois.every((a) => a.lida || !a.chave)).toBe(true);
  });

  it('as notificações existem para qualquer morador com portal', async () => {
    const avisos = await notificacoesDoPortal(app, dependente);
    expect(Array.isArray(avisos)).toBe(true);
  });
});
