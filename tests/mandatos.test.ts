import { beforeAll, describe, expect, it } from 'vitest';
import { bancos, novaOrganizacao, novoUsuario } from './apoio.js';
import { criarPapel } from '../src/identidade/papeis.js';
import {
  adicionarParticipante,
  concederMandato,
  encerrarMandato,
} from '../src/identidade/participacoes.js';
import { criarLicenca, definirModulo } from '../src/plataforma/servico.js';
import { permissoesEfetivas } from '../src/autorizacao/permissoes.js';
import { comOrganizacao } from '../src/nucleo/db.js';
import { ErroValidacao } from '../src/nucleo/erros.js';

const app = bancos.app;

/** Datas relativas a hoje, para o teste não envelhecer. */
const dia = (offset: number): string => {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + offset);
  return d.toISOString().slice(0, 10);
};

const permissoesDe = (ctx: { organizacaoId: string; usuarioId: string }): Promise<Set<string>> =>
  comOrganizacao(app, ctx.organizacaoId, (c) => permissoesEfetivas(c, ctx));

describe('mandato com vigência', () => {
  let admin: { organizacaoId: string; usuarioId: string };
  let organizacaoId: string;

  beforeAll(async () => {
    const org = await novaOrganizacao();
    organizacaoId = org.id;
    const modulos = ['portal_morador', 'cadastro_basico', 'financeiro'];
    await criarLicenca(bancos.plataforma, { organizacaoId, tipo: 'especial', modulos, validaDe: '2020-01-01' });
    for (const m of modulos) await definirModulo(bancos.plataforma, organizacaoId, m, true);
    admin = { organizacaoId, usuarioId: org.admin.id };
    await criarPapel(app, admin, { codigo: 'morador_teste', nome: 'Morador', permissoes: ['financeiro.ver'] });
    await criarPapel(app, admin, { codigo: 'tesouraria_teste', nome: 'Tesouraria', permissoes: ['contabilidade.ver', 'contabilidade.lancar'] });
    await criarPapel(app, admin, { codigo: 'fechamento_teste', nome: 'Fechamento', permissoes: ['contabilidade.fechar'] });
  });

  it('soma as ferramentas do cargo ao que o morador já vê', async () => {
    const u = await novoUsuario();
    await adicionarParticipante(app, admin, { email: u.email, papeis: ['morador_teste'] });
    const ctx = { organizacaoId, usuarioId: u.id };

    // Só morador: nada de contabilidade.
    const antes = await permissoesDe(ctx);
    expect(antes.has('financeiro.ver')).toBe(true);
    expect(antes.has('contabilidade.ver')).toBe(false);

    await concederMandato(app, admin, { usuarioId: u.id, papel: 'tesouraria_teste', de: dia(-30), ate: dia(30) });

    // Agora soma: continua morador e passa a ver a contabilidade.
    const depois = await permissoesDe(ctx);
    expect(depois.has('financeiro.ver')).toBe(true);
    expect(depois.has('contabilidade.ver')).toBe(true);
    expect(depois.has('contabilidade.lancar')).toBe(true);
  });

  it('mandato vencido deixa só o portal do morador, sem ninguém revogar nada', async () => {
    const u = await novoUsuario();
    await adicionarParticipante(app, admin, { email: u.email, papeis: ['morador_teste'] });
    const ctx = { organizacaoId, usuarioId: u.id };
    // Mandato que terminou ontem.
    await concederMandato(app, admin, { usuarioId: u.id, papel: 'tesouraria_teste', de: dia(-400), ate: dia(-1) });

    const p = await permissoesDe(ctx);
    expect(p.has('contabilidade.ver')).toBe(false);
    expect(p.has('contabilidade.lancar')).toBe(false);
    expect(p.has('financeiro.ver')).toBe(true);
  });

  it('mandato que ainda não começou não vale', async () => {
    const u = await novoUsuario();
    await adicionarParticipante(app, admin, { email: u.email, papeis: ['morador_teste'] });
    await concederMandato(app, admin, { usuarioId: u.id, papel: 'tesouraria_teste', de: dia(10), ate: dia(400) });

    const p = await permissoesDe({ organizacaoId, usuarioId: u.id });
    expect(p.has('contabilidade.ver')).toBe(false);
  });

  it('encerrar o mandato corta o acesso e guarda até quando valeu', async () => {
    const u = await novoUsuario();
    await adicionarParticipante(app, admin, { email: u.email, papeis: ['morador_teste'] });
    const ctx = { organizacaoId, usuarioId: u.id };
    await concederMandato(app, admin, { usuarioId: u.id, papel: 'tesouraria_teste', de: dia(-10) });
    expect((await permissoesDe(ctx)).has('contabilidade.ver')).toBe(true);

    await encerrarMandato(app, admin, { usuarioId: u.id, papel: 'tesouraria_teste', em: dia(-1) });
    expect((await permissoesDe(ctx)).has('contabilidade.ver')).toBe(false);

    // O vínculo continua no banco, com a data em que terminou.
    const linha = await comOrganizacao(app, organizacaoId, async (c) =>
      (await c.query(
        `SELECT pr.vigente_ate FROM identidade.participacao_papeis pr
           JOIN identidade.participacoes pa ON pa.organizacao_id = pr.organizacao_id AND pa.id = pr.participacao_id
           JOIN identidade.papeis pl ON pl.organizacao_id = pr.organizacao_id AND pl.id = pr.papel_id
          WHERE pr.organizacao_id = $1 AND pa.usuario_id = $2 AND pl.codigo = 'tesouraria_teste'`,
        [organizacaoId, u.id],
      )).rows[0],
    );
    expect(linha.vigente_ate.toISOString().slice(0, 10)).toBe(dia(-1));
  });

  it('não encerra duas vezes o mesmo mandato', async () => {
    const u = await novoUsuario();
    await adicionarParticipante(app, admin, { email: u.email, papeis: ['morador_teste'] });
    await concederMandato(app, admin, { usuarioId: u.id, papel: 'tesouraria_teste', de: dia(-10), ate: dia(-2) });
    await expect(
      encerrarMandato(app, admin, { usuarioId: u.id, papel: 'tesouraria_teste' }),
    ).rejects.toBeInstanceOf(ErroValidacao);
  });

  it('recusa fim de mandato anterior ao início', async () => {
    const u = await novoUsuario();
    await adicionarParticipante(app, admin, { email: u.email, papeis: ['morador_teste'] });
    await expect(
      concederMandato(app, admin, { usuarioId: u.id, papel: 'tesouraria_teste', de: dia(10), ate: dia(1) }),
    ).rejects.toBeInstanceOf(ErroValidacao);
  });

  it('segregação de funções: lançar e fechar não convivem no mesmo período', async () => {
    const u = await novoUsuario();
    await adicionarParticipante(app, admin, { email: u.email, papeis: ['morador_teste'] });
    await concederMandato(app, admin, { usuarioId: u.id, papel: 'tesouraria_teste', de: dia(-10), ate: dia(10) });
    await expect(
      concederMandato(app, admin, { usuarioId: u.id, papel: 'fechamento_teste', de: dia(0), ate: dia(20) }),
    ).rejects.toThrow();
  });

  it('segregação de funções: mandatos em períodos distintos são permitidos', async () => {
    const u = await novoUsuario();
    await adicionarParticipante(app, admin, { email: u.email, papeis: ['morador_teste'] });
    // Lançou até o ano passado; agora só confere e fecha.
    await concederMandato(app, admin, { usuarioId: u.id, papel: 'tesouraria_teste', de: dia(-800), ate: dia(-400) });
    await concederMandato(app, admin, { usuarioId: u.id, papel: 'fechamento_teste', de: dia(-30) });

    const p = await permissoesDe({ organizacaoId, usuarioId: u.id });
    expect(p.has('contabilidade.fechar')).toBe(true);
    expect(p.has('contabilidade.lancar')).toBe(false);
  });

  it('não concede mandato a quem não participa da organização', async () => {
    const forasteiro = await novoUsuario();
    await expect(
      concederMandato(app, admin, { usuarioId: forasteiro.id, papel: 'tesouraria_teste', de: dia(0) }),
    ).rejects.toBeInstanceOf(ErroValidacao);
  });
});
