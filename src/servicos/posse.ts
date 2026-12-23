import type pg from 'pg';
import { comOrganizacao } from '../nucleo/db';
import { ErroValidacao } from '../nucleo/erros';
import { exigir, type Contexto } from '../autorizacao/permissoes';
import { registrar } from '../auditoria/registro';

export type AvisoEmail = (p: { para: string; assunto: string; texto: string }) => Promise<void>;

export type DecisaoPosse = 'aceita' | 'reprovada';

/** Pedidos abertos de proprietário ou inquilino, com a última verificação de posse. Exige posse.verificar. */
export async function pedidosParaVerificarPosse(pool: pg.Pool, ctx: Contexto) {
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'posse.verificar');
    const r = await c.query(
      `SELECT a.id, a.protocolo, a.unidade_identificador, a.condicao,
              (SELECT string_agg(d.nome, ', ' ORDER BY d.criado_em)
                 FROM servicos.documentos_mudanca d
                WHERE d.organizacao_id = a.organizacao_id AND d.autorizacao_id = a.id AND d.tipo = 'contrato') AS contratos,
              (SELECT v.decisao FROM servicos.verificacoes_posse v
                WHERE v.organizacao_id = a.organizacao_id AND v.autorizacao_id = a.id
                ORDER BY v.verificado_em DESC LIMIT 1) AS ultima_decisao
         FROM servicos.autorizacoes_mudanca a
        WHERE a.organizacao_id = $1 AND a.estado = 'aberta' AND a.condicao IN ('proprietario','inquilino')
        ORDER BY a.criado_em`,
      [ctx.organizacaoId],
    );
    return r.rows as { id: string; protocolo: string; unidade_identificador: string; condicao: string; contratos: string | null; ultima_decisao: DecisaoPosse | null }[];
  });
}

/** Pedidos de posse ou aluguel de UMA unidade, abertos ou já decididos. Exige posse.verificar. */
export async function posseDaUnidade(pool: pg.Pool, ctx: Contexto, unidadeIdentificador: string) {
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'posse.verificar');
    const r = await c.query(
      `SELECT a.id, a.protocolo, a.condicao, a.estado, a.criado_em,
              (SELECT string_agg(d.nome, ', ' ORDER BY d.criado_em)
                 FROM servicos.documentos_mudanca d
                WHERE d.organizacao_id = a.organizacao_id AND d.autorizacao_id = a.id AND d.tipo = 'contrato') AS contratos,
              (SELECT v.decisao FROM servicos.verificacoes_posse v
                WHERE v.organizacao_id = a.organizacao_id AND v.autorizacao_id = a.id
                ORDER BY v.verificado_em DESC LIMIT 1) AS ultima_decisao
         FROM servicos.autorizacoes_mudanca a
        WHERE a.organizacao_id = $1 AND a.unidade_identificador = $2 AND a.condicao IN ('proprietario','inquilino')
        ORDER BY a.criado_em DESC`,
      [ctx.organizacaoId, unidadeIdentificador],
    );
    return r.rows as { id: string; protocolo: string; condicao: string; estado: string; criado_em: Date; contratos: string | null; ultima_decisao: DecisaoPosse | null }[];
  });
}

/** Quantos pedidos de posse ou aluguel aguardam verificação. Exige posse.verificar. */
export async function contarPosseParaVerificar(pool: pg.Pool, ctx: Contexto): Promise<number> {
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'posse.verificar');
    const r = await c.query(
      `SELECT count(*)::int AS total
         FROM servicos.autorizacoes_mudanca a
        WHERE a.organizacao_id = $1 AND a.estado = 'aberta' AND a.condicao IN ('proprietario','inquilino')
          AND NOT EXISTS (SELECT 1 FROM servicos.verificacoes_posse v
                           WHERE v.organizacao_id = a.organizacao_id AND v.autorizacao_id = a.id)`,
      [ctx.organizacaoId],
    );
    return r.rows[0].total as number;
  });
}

/**
 * Administradora verifica o documento de posse ou de aluguel. Reprovação exige motivo e avisa o solicitante por e-mail.
 * Não aprova a mudança: a decisão final continua com o Setor de Obras.
 */
export async function verificarPosse(
  pool: pg.Pool,
  ctx: Contexto,
  p: { autorizacaoId: string; decisao: DecisaoPosse; motivo?: string; observacao?: string },
  avisar?: AvisoEmail,
): Promise<void> {
  const motivo = p.motivo?.trim() || undefined;
  if (p.decisao === 'reprovada' && !motivo) throw new ErroValidacao('Informe o motivo da reprovação');
  const observacao = p.observacao?.trim() || undefined;

  const aviso = await comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'posse.verificar');
    const pedido = (
      await c.query(
        `SELECT protocolo, email, condicao, estado FROM servicos.autorizacoes_mudanca
          WHERE organizacao_id = $1 AND id = $2`,
        [ctx.organizacaoId, p.autorizacaoId],
      )
    ).rows[0];
    if (!pedido) throw new ErroValidacao('Pedido não encontrado');
    if (pedido.estado !== 'aberta') throw new ErroValidacao('Pedido não está aberto');
    if (pedido.condicao !== 'proprietario' && pedido.condicao !== 'inquilino') throw new ErroValidacao('Este pedido não exige documento de posse ou de aluguel');

    await c.query(
      `INSERT INTO servicos.verificacoes_posse (organizacao_id, autorizacao_id, decisao, motivo, observacao, verificado_por)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [ctx.organizacaoId, p.autorizacaoId, p.decisao, motivo ?? null, observacao ?? null, ctx.usuarioId],
    );
    await registrar(c, {
      organizacaoId: ctx.organizacaoId,
      usuarioId: ctx.usuarioId,
      acao: p.decisao === 'aceita' ? 'posse_verificada_aceita' : 'posse_verificada_reprovada',
      alvoTipo: 'autorizacao_mudanca',
      alvoId: p.autorizacaoId,
    });
    return p.decisao === 'reprovada' ? { email: pedido.email as string, protocolo: pedido.protocolo as string, motivo: motivo! } : null;
  });

  if (aviso && avisar) {
    // A reprovação já está gravada; falha no e-mail não desfaz a decisão.
    try {
      await avisar({
        para: aviso.email,
        assunto: `Pedido ${aviso.protocolo}: documento de posse ou de aluguel reprovado`,
        texto: `O documento enviado para o seu pedido ${aviso.protocolo} foi reprovado.\n\nMotivo: ${aviso.motivo}\n\nEnvie um novo documento pelo site.`,
      });
    } catch {
      // Sem e-mail, o pedido continua reprovado; a administração pode avisar por outro canal.
    }
  }
}
