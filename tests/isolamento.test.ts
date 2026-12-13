import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bancos, fecharBancos, novaOrganizacao, novoUsuario } from './apoio.js';
import { comOrganizacao } from '../src/nucleo/db.js';
import { adicionarParticipante } from '../src/identidade/participacoes.js';
import { definirModulo } from '../src/plataforma/servico.js';
import { ErroAutorizacao } from '../src/nucleo/erros.js';

const app = bancos.app;

describe('isolamento entre organizações', () => {
  let A: Awaited<ReturnType<typeof novaOrganizacao>>;
  let B: Awaited<ReturnType<typeof novaOrganizacao>>;
  let papelDeB: string;

  beforeAll(async () => {
    A = await novaOrganizacao();
    B = await novaOrganizacao();
    await definirModulo(bancos.plataforma, B.id, 'site_publico', true);
    papelDeB = (
      await bancos.dono.query("SELECT id FROM identidade.papeis WHERE organizacao_id = $1 AND codigo = 'administrador'", [B.id])
    ).rows[0].id;
  });
  afterAll(fecharBancos);

  it('não lê participações de outra organização, mesmo com o ID da organização', async () => {
    const r = await comOrganizacao(app, A.id, (c) =>
      c.query('SELECT id FROM identidade.participacoes WHERE organizacao_id = $1', [B.id]),
    );
    expect(r.rowCount).toBe(0);
  });

  it('sem contexto de organização, nenhuma linha de cliente é visível (falha fechada)', async () => {
    const r = await app.query('SELECT id FROM identidade.participacoes');
    expect(r.rowCount).toBe(0);
  });

  it('não grava dados em outra organização', async () => {
    const outro = await novoUsuario();
    await expect(
      comOrganizacao(app, A.id, (c) =>
        c.query('INSERT INTO identidade.participacoes (organizacao_id, usuario_id) VALUES ($1, $2)', [B.id, outro.id]),
      ),
    ).rejects.toThrow(/row-level security/);
  });

  it('não altera papel de outra organização usando o ID conhecido', async () => {
    const r = await comOrganizacao(app, A.id, (c) =>
      c.query('UPDATE identidade.papeis SET nome = $1 WHERE id = $2', ['invadido', papelDeB]),
    );
    expect(r.rowCount).toBe(0);
  });

  it('não vincula papel de outra organização (chave composta)', async () => {
    const outro = await novoUsuario();
    await expect(
      comOrganizacao(app, A.id, async (c) => {
        const p = await c.query(
          'INSERT INTO identidade.participacoes (organizacao_id, usuario_id) VALUES ($1, $2) RETURNING id',
          [A.id, outro.id],
        );
        await c.query(
          'INSERT INTO identidade.participacao_papeis (organizacao_id, participacao_id, papel_id) VALUES ($1, $2, $3)',
          [A.id, p.rows[0].id, papelDeB],
        );
      }),
    ).rejects.toThrow(/foreign key/);
  });

  it('não lê módulos nem auditoria de outra organização', async () => {
    const modulos = await comOrganizacao(app, A.id, (c) =>
      c.query('SELECT modulo FROM plataforma.modulos_organizacao WHERE organizacao_id = $1', [B.id]),
    );
    const auditoria = await comOrganizacao(app, A.id, (c) =>
      c.query('SELECT id FROM auditoria.eventos WHERE organizacao_id = $1', [B.id]),
    );
    expect(modulos.rowCount).toBe(0);
    expect(auditoria.rowCount).toBe(0);
  });

  it('administrador de A não administra B usando IDs conhecidos', async () => {
    const alvo = await novoUsuario();
    await expect(
      adicionarParticipante(app, { organizacaoId: B.id, usuarioId: A.admin.id }, { email: alvo.email, papeis: ['gestor_sistema'] }),
    ).rejects.toBeInstanceOf(ErroAutorizacao);
  });

  it('super admin de plataforma não lê senhas, sessões nem dados pessoais', async () => {
    await expect(bancos.plataforma.query('SELECT senha_hash FROM identidade.usuarios')).rejects.toThrow(/permission denied/);
    await expect(bancos.plataforma.query('SELECT token_hash FROM identidade.sessoes')).rejects.toThrow(/permission denied/);
    await expect(bancos.plataforma.query('SELECT mfa_segredo_cifrado FROM identidade.usuarios')).rejects.toThrow(/permission denied/);
    await expect(bancos.plataforma.query('SELECT * FROM identidade.participacoes')).rejects.toThrow(/permission denied/);
  });

  it('o app não pode alterar a tabela de auditoria', async () => {
    await expect(app.query("UPDATE auditoria.eventos SET acao = 'x'")).rejects.toThrow(/permission denied/);
  });
});
