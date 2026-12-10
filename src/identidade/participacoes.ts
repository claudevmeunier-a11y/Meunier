import type pg from 'pg';
import { comOrganizacao } from '../nucleo/db.js';
import { ErroValidacao } from '../nucleo/erros.js';
import { exigir, type Contexto } from '../autorizacao/permissoes.js';
import { registrar } from '../auditoria/registro.js';

export async function adicionarParticipante(
  pool: pg.Pool,
  ctx: Contexto,
  p: { email: string; papeis: string[] },
): Promise<string> {
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'usuarios.gerenciar');

    const usuario = (
      await c.query('SELECT id FROM identidade.usuarios WHERE email = $1', [p.email.trim().toLowerCase()])
    ).rows[0];
    if (!usuario) throw new ErroValidacao('Usuário não encontrado');

    const participacaoId = (
      await c.query(
        'INSERT INTO identidade.participacoes (organizacao_id, usuario_id) VALUES ($1, $2) RETURNING id',
        [ctx.organizacaoId, usuario.id],
      )
    ).rows[0].id as string;

    for (const codigo of p.papeis) {
      const papel = (await c.query('SELECT id FROM identidade.papeis WHERE codigo = $1', [codigo])).rows[0];
      if (!papel) throw new ErroValidacao(`Papel inexistente: ${codigo}`);
      await c.query(
        `INSERT INTO identidade.participacao_papeis (organizacao_id, participacao_id, papel_id)
         VALUES ($1, $2, $3)`,
        [ctx.organizacaoId, participacaoId, papel.id],
      );
    }

    await registrar(c, {
      organizacaoId: ctx.organizacaoId,
      usuarioId: ctx.usuarioId,
      acao: 'participante_adicionado',
      alvoTipo: 'participacao',
      alvoId: participacaoId,
      dados: { papeis: p.papeis },
    });
    return participacaoId;
  });
}

/** Desativa a participação. Não apaga o histórico. */
export async function desativarParticipante(pool: pg.Pool, ctx: Contexto, participacaoId: string): Promise<void> {
  await comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'usuarios.gerenciar');
    const r = await c.query(
      'UPDATE identidade.participacoes SET ativo = false WHERE id = $1 AND ativo RETURNING id',
      [participacaoId],
    );
    if (r.rowCount === 0) throw new ErroValidacao('Participação não encontrada ou já inativa');
    await registrar(c, {
      organizacaoId: ctx.organizacaoId,
      usuarioId: ctx.usuarioId,
      acao: 'participante_desativado',
      alvoTipo: 'participacao',
      alvoId: participacaoId,
    });
  });
}
