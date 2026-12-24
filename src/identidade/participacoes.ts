import type pg from 'pg';
import { comOrganizacao } from '../nucleo/db';
import { ErroValidacao } from '../nucleo/erros';
import { exigir, type Contexto } from '../autorizacao/permissoes';
import { registrar } from '../auditoria/registro';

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

    // Perfil excluído antes: o vínculo é reaberto com os novos papéis (o histórico continua na auditoria).
    const excluida = (await c.query(
      'SELECT id FROM identidade.participacoes WHERE organizacao_id = $1 AND usuario_id = $2 AND excluido_em IS NOT NULL',
      [ctx.organizacaoId, usuario.id],
    )).rows[0] as { id: string } | undefined;
    let participacaoId: string;
    if (excluida) {
      participacaoId = excluida.id;
      await c.query('UPDATE identidade.participacoes SET ativo = true, excluido_em = NULL WHERE organizacao_id = $1 AND id = $2', [ctx.organizacaoId, participacaoId]);
      await c.query('DELETE FROM identidade.participacao_papeis WHERE organizacao_id = $1 AND participacao_id = $2', [ctx.organizacaoId, participacaoId]);
    } else {
      participacaoId = (
        await c.query(
          'INSERT INTO identidade.participacoes (organizacao_id, usuario_id) VALUES ($1, $2) RETURNING id',
          [ctx.organizacaoId, usuario.id],
        )
      ).rows[0].id as string;
    }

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
      dados: { papeis: p.papeis, ...(excluida ? { reincluido: true } : {}) },
    });
    return participacaoId;
  });
}

/**
 * Concede um papel de mandato a quem já participa da organização, com vigência.
 * O papel se soma aos que a pessoa já tem: um diretor continua morador e passa a
 * ver as ferramentas do cargo. Vencida a vigência, elas somem sozinhas.
 */
export async function concederMandato(
  pool: pg.Pool,
  ctx: Contexto,
  p: { usuarioId: string; papel: string; de: string; ate?: string },
): Promise<void> {
  await comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'usuarios.gerenciar');
    if (p.ate && p.ate < p.de) throw new ErroValidacao('O fim do mandato não pode ser antes do início');

    const participacao = (await c.query(
      'SELECT id FROM identidade.participacoes WHERE organizacao_id = $1 AND usuario_id = $2 AND excluido_em IS NULL',
      [ctx.organizacaoId, p.usuarioId],
    )).rows[0] as { id: string } | undefined;
    if (!participacao) throw new ErroValidacao('Pessoa não encontrada nesta organização');

    const papel = (await c.query(
      'SELECT id FROM identidade.papeis WHERE organizacao_id = $1 AND codigo = $2',
      [ctx.organizacaoId, p.papel],
    )).rows[0] as { id: string } | undefined;
    if (!papel) throw new ErroValidacao(`Papel inexistente: ${p.papel}`);

    const r = await c.query(
      `INSERT INTO identidade.participacao_papeis
         (organizacao_id, participacao_id, papel_id, vigente_de, vigente_ate)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (organizacao_id, participacao_id, papel_id) DO NOTHING
       RETURNING papel_id`,
      [ctx.organizacaoId, participacao.id, papel.id, p.de, p.ate ?? null],
    );
    if (r.rowCount === 0) throw new ErroValidacao('Esta pessoa já tem este papel');

    await registrar(c, {
      organizacaoId: ctx.organizacaoId,
      usuarioId: ctx.usuarioId,
      acao: 'mandato_concedido',
      alvoTipo: 'participacao',
      alvoId: participacao.id,
      dados: { papel: p.papel, de: p.de, ate: p.ate ?? null },
    });
  });
}

/**
 * Encerra um mandato na data informada (por padrão, hoje). O vínculo não é apagado:
 * fica no histórico dizendo quem exerceu o cargo e até quando, o que a prestação de
 * contas de exercícios passados precisa saber.
 */
export async function encerrarMandato(
  pool: pg.Pool,
  ctx: Contexto,
  p: { usuarioId: string; papel: string; em?: string },
): Promise<void> {
  await comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'usuarios.gerenciar');
    const r = await c.query(
      `UPDATE identidade.participacao_papeis pr
          SET vigente_ate = COALESCE($4::date, current_date)
         FROM identidade.participacoes pa, identidade.papeis pl
        WHERE pa.organizacao_id = pr.organizacao_id AND pa.id = pr.participacao_id
          AND pl.organizacao_id = pr.organizacao_id AND pl.id = pr.papel_id
          AND pr.organizacao_id = $1 AND pa.usuario_id = $2 AND pl.codigo = $3
          AND (pr.vigente_ate IS NULL OR pr.vigente_ate > COALESCE($4::date, current_date))
       RETURNING pa.id`,
      [ctx.organizacaoId, p.usuarioId, p.papel, p.em ?? null],
    );
    if (r.rowCount === 0) throw new ErroValidacao('Mandato não encontrado ou já encerrado');
    await registrar(c, {
      organizacaoId: ctx.organizacaoId,
      usuarioId: ctx.usuarioId,
      acao: 'mandato_encerrado',
      alvoTipo: 'participacao',
      alvoId: r.rows[0].id as string,
      dados: { papel: p.papel, em: p.em ?? null },
    });
  });
}

/** Exclui o perfil da lista e bloqueia o acesso. O histórico (auditoria) permanece com o nome. */
export async function excluirParticipante(pool: pg.Pool, ctx: Contexto, participacaoId: string): Promise<void> {
  await comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'usuarios.gerenciar');
    const alvo = (await c.query(
      `SELECT pa.usuario_id, u.nome, u.email FROM identidade.participacoes pa
         JOIN identidade.usuarios u ON u.id = pa.usuario_id
        WHERE pa.organizacao_id = $1 AND pa.id = $2 AND pa.excluido_em IS NULL`,
      [ctx.organizacaoId, participacaoId],
    )).rows[0];
    if (!alvo) throw new ErroValidacao('Pessoa não encontrada nesta organização');
    if (alvo.usuario_id === ctx.usuarioId) throw new ErroValidacao('Você não pode excluir o seu próprio acesso');
    await c.query(
      'UPDATE identidade.participacoes SET ativo = false, excluido_em = now() WHERE organizacao_id = $1 AND id = $2',
      [ctx.organizacaoId, participacaoId],
    );
    await registrar(c, {
      organizacaoId: ctx.organizacaoId,
      usuarioId: ctx.usuarioId,
      acao: 'participante_excluido',
      alvoTipo: 'participacao',
      alvoId: participacaoId,
      dados: { nome: alvo.nome, email: alvo.email },
    });
  });
}

/** Reativa uma participação desativada (não excluída). */
export async function reativarParticipante(pool: pg.Pool, ctx: Contexto, participacaoId: string): Promise<void> {
  await comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'usuarios.gerenciar');
    const r = await c.query(
      'UPDATE identidade.participacoes SET ativo = true WHERE organizacao_id = $1 AND id = $2 AND NOT ativo AND excluido_em IS NULL RETURNING id',
      [ctx.organizacaoId, participacaoId],
    );
    if (r.rowCount === 0) throw new ErroValidacao('Participação não encontrada ou já ativa');
    await registrar(c, { organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId, acao: 'participante_reativado', alvoTipo: 'participacao', alvoId: participacaoId });
  });
}

/** Desativa a participação. Não apaga o histórico. */
export async function desativarParticipante(pool: pg.Pool, ctx: Contexto, participacaoId: string): Promise<void> {
  await comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'usuarios.gerenciar');
    const alvo = (await c.query('SELECT usuario_id FROM identidade.participacoes WHERE organizacao_id = $1 AND id = $2', [ctx.organizacaoId, participacaoId])).rows[0];
    if (alvo?.usuario_id === ctx.usuarioId) throw new ErroValidacao('Você não pode excluir o seu próprio acesso');
    const r = await c.query(
      'UPDATE identidade.participacoes SET ativo = false WHERE organizacao_id = $1 AND id = $2 AND ativo AND excluido_em IS NULL RETURNING id',
      [ctx.organizacaoId, participacaoId],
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
