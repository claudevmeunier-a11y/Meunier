import type pg from 'pg';
import { comOrganizacao } from '../nucleo/db';
import { ErroValidacao } from '../nucleo/erros';
import { exigir, type Contexto } from '../autorizacao/permissoes';
import { registrar } from '../auditoria/registro';
import { tipoDocumentoReal } from '../servicos/servico';

const TAMANHO_MAXIMO = 5 * 1024 * 1024;

/** Guarda a foto da área comum. Só imagem (JPEG, PNG ou WebP), até 5 MB. Exige reservas.gerenciar. */
export async function salvarFotoEspaco(pool: pg.Pool, ctx: Contexto, espacoId: string, dados: Buffer): Promise<void> {
  if (dados.length === 0) throw new ErroValidacao('Envie a foto da área');
  if (dados.length > TAMANHO_MAXIMO) throw new ErroValidacao('A foto deve ter até 5 MB');
  const tipo = tipoDocumentoReal(dados);
  if (!tipo || !tipo.startsWith('image/')) throw new ErroValidacao('A foto deve ser JPEG, PNG ou WebP');
  await comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'reservas.gerenciar');
    const r = await c.query(
      'UPDATE reservas.espacos SET foto = $3, foto_tipo = $4 WHERE organizacao_id = $1 AND id = $2 RETURNING id',
      [ctx.organizacaoId, espacoId, dados, tipo],
    );
    if (!r.rows[0]) throw new ErroValidacao('Espaço não encontrado');
    await registrar(c, { organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId, acao: 'espaco_foto_enviada', alvoTipo: 'espaco', alvoId: espacoId, dados: {} });
  });
}

/** Foto da área para exibir na lista de reservas. Exige reservas.ver. */
export async function lerFotoEspaco(pool: pg.Pool, ctx: Contexto, espacoId: string): Promise<{ tipo: string; dados: Buffer } | null> {
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'reservas.ver');
    const r = await c.query(
      'SELECT foto, foto_tipo FROM reservas.espacos WHERE organizacao_id = $1 AND id = $2 AND foto IS NOT NULL',
      [ctx.organizacaoId, espacoId],
    );
    const l = r.rows[0];
    return l ? { tipo: l.foto_tipo as string, dados: l.foto as Buffer } : null;
  });
}
