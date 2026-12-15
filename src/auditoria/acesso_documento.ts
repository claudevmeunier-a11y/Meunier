import type pg from 'pg';
import { comOrganizacao } from '../nucleo/db';
import { registrar } from './registro';
import type { Contexto } from '../autorizacao/permissoes';

/**
 * Registra a visualização ou o download de um documento cujo serviço de leitura ainda não audita.
 * Chamado só depois que o serviço liberou o arquivo (permissão já conferida).
 */
export async function registrarAcessoDocumento(
  pool: pg.Pool, ctx: Contexto, d: { alvoTipo: string; alvoId: string; modo: 'visualizar' | 'baixar' },
): Promise<void> {
  await comOrganizacao(pool, ctx.organizacaoId, (c) =>
    registrar(c, { organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId, acao: d.modo === 'visualizar' ? 'documento_visualizado' : 'documento_baixado', alvoTipo: d.alvoTipo, alvoId: d.alvoId }));
}
