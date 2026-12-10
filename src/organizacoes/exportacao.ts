import type pg from 'pg';
import { comOrganizacao } from '../nucleo/db.js';
import { exigir, type Contexto } from '../autorizacao/permissoes.js';
import { registrar } from '../auditoria/registro.js';

/**
 * Exportação completa dos dados da organização (JSON).
 * Não inclui senhas, segredos de MFA, tokens nem dados de outras organizações.
 */
export async function exportarOrganizacao(pool: pg.Pool, ctx: Contexto): Promise<Record<string, unknown>> {
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'exportacao.solicitar');
    const consulta = async (sql: string) => (await c.query(sql, [ctx.organizacaoId])).rows;

    const dados = {
      formato_versao: 1,
      exportado_em: new Date().toISOString(),
      organizacao: await consulta('SELECT slug, nome, status, criado_em FROM plataforma.organizacoes WHERE id = $1'),
      papeis: await consulta('SELECT codigo, nome FROM identidade.papeis WHERE organizacao_id = $1 ORDER BY codigo'),
      papel_permissoes: await consulta(
        `SELECT p.codigo AS papel, pp.permissao
           FROM identidade.papel_permissoes pp
           JOIN identidade.papeis p ON p.organizacao_id = pp.organizacao_id AND p.id = pp.papel_id
          WHERE pp.organizacao_id = $1 ORDER BY p.codigo, pp.permissao`,
      ),
      participantes: await consulta(
        `SELECT u.nome, u.email, pa.ativo, pa.criado_em,
                COALESCE(array_agg(p.codigo ORDER BY p.codigo) FILTER (WHERE p.codigo IS NOT NULL), '{}') AS papeis
           FROM identidade.participacoes pa
           JOIN identidade.usuarios u ON u.id = pa.usuario_id
           LEFT JOIN identidade.participacao_papeis pr
             ON pr.organizacao_id = pa.organizacao_id AND pr.participacao_id = pa.id
           LEFT JOIN identidade.papeis p ON p.organizacao_id = pr.organizacao_id AND p.id = pr.papel_id
          WHERE pa.organizacao_id = $1
          GROUP BY u.nome, u.email, pa.ativo, pa.criado_em
          ORDER BY u.email`,
      ),
      modulos: await consulta(
        'SELECT modulo, habilitado, atualizado_em FROM plataforma.modulos_organizacao WHERE organizacao_id = $1 ORDER BY modulo',
      ),
      licencas: await consulta(
        'SELECT id, tipo, plano, valida_de, valida_ate, status FROM plataforma.licencas WHERE organizacao_id = $1',
      ),
      auditoria: await consulta(
        'SELECT acao, alvo_tipo, alvo_id, dados, criado_em FROM auditoria.eventos WHERE organizacao_id = $1 ORDER BY id',
      ),
    };

    await registrar(c, { organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId, acao: 'exportacao_gerada' });
    return dados;
  });
}
