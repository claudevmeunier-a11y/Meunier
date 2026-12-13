import type pg from 'pg';
import { comOrganizacao } from '../nucleo/db';
import { ErroValidacao } from '../nucleo/erros';
import { exigir, type Contexto } from '../autorizacao/permissoes';
import { registrar } from '../auditoria/registro';

/** Perfil do gestor do sistema: sempre mantém tudo, para não se trancar para fora. */
export const PERFIL_GESTOR = 'gestor_sistema';

export type PerfilControle = { codigo: string; nome: string };
export type LinhaControle = {
  funcionalidade: string;
  titulo: string;
  grupo: string;
  /** Permissão que liga e desliga a área. Áreas do portal sem permissão própria usam portal.acessar. */
  permissao: string;
  /** Códigos dos perfis que têm a permissão. */
  perfis: string[];
};
export type MatrizControle = { perfis: PerfilControle[]; linhas: LinhaControle[] };

/** Matriz de controle: áreas (linhas) × perfis (colunas). Só o gestor do sistema (sistema.configurar). */
export async function matrizDeControle(pool: pg.Pool, ctx: Contexto): Promise<MatrizControle> {
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'sistema.configurar');
    const perfis = (await c.query(
      'SELECT codigo, nome FROM identidade.papeis WHERE organizacao_id = $1 ORDER BY nome',
      [ctx.organizacaoId],
    )).rows as PerfilControle[];
    const funcs = (await c.query(
      `SELECT codigo, titulo, grupo, COALESCE(permissao, 'portal.acessar') AS permissao
         FROM identidade.funcionalidades WHERE ativo ORDER BY ordem`,
    )).rows as Array<{ codigo: string; titulo: string; grupo: string; permissao: string }>;
    const concedidas = (await c.query(
      `SELECT p.codigo AS perfil, pp.permissao
         FROM identidade.papel_permissoes pp
         JOIN identidade.papeis p ON p.id = pp.papel_id AND p.organizacao_id = pp.organizacao_id
        WHERE pp.organizacao_id = $1`,
      [ctx.organizacaoId],
    )).rows as Array<{ perfil: string; permissao: string }>;
    const linhas = funcs.map((f) => ({
      funcionalidade: f.codigo,
      titulo: f.titulo,
      grupo: f.grupo,
      permissao: f.permissao,
      perfis: concedidas.filter((x) => x.permissao === f.permissao).map((x) => x.perfil),
    }));
    return { perfis, linhas };
  });
}

/**
 * Grava a matriz enviada: liga ou desliga, em uma transação, a permissão de cada perfil.
 * Só altera o que mudou e registra cada mudança na auditoria. O perfil do gestor é sempre mantido.
 */
export async function salvarMatrizDeControle(
  pool: pg.Pool,
  ctx: Contexto,
  recebido: Array<{ perfil: string; permissao: string }>,
): Promise<number> {
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'sistema.configurar');
    // O gestor do sistema tem tudo sempre: entradas dele são ignoradas.
    const desejado = recebido.filter((d) => d.perfil !== PERFIL_GESTOR);
    const perfisValidos = new Set((await c.query('SELECT codigo FROM identidade.papeis WHERE organizacao_id = $1', [ctx.organizacaoId])).rows.map((r) => r.codigo as string));
    // Só mexe nas permissões que aparecem na matriz. As demais ficam como estão.
    const controladas = new Set((await c.query(
      `SELECT DISTINCT COALESCE(permissao, 'portal.acessar') AS permissao FROM identidade.funcionalidades WHERE ativo`,
    )).rows.map((r) => r.permissao as string));
    for (const d of desejado) {
      if (!perfisValidos.has(d.perfil)) throw new ErroValidacao('Perfil inválido');
      if (!controladas.has(d.permissao)) throw new ErroValidacao('Permissão inválida');
    }
    const atuais = (await c.query(
      `SELECT p.codigo AS perfil, pp.permissao
         FROM identidade.papel_permissoes pp
         JOIN identidade.papeis p ON p.id = pp.papel_id AND p.organizacao_id = pp.organizacao_id
        WHERE pp.organizacao_id = $1`,
      [ctx.organizacaoId],
    )).rows as Array<{ perfil: string; permissao: string }>;
    const chave = (x: { perfil: string; permissao: string }) => `${x.perfil}|${x.permissao}`;
    const atuaisSet = new Set(atuais.map(chave));
    const desejadoSet = new Set(desejado.map(chave));
    let mudancas = 0;
    for (const d of desejado) {
      if (atuaisSet.has(chave(d))) continue;
      await c.query(
        `INSERT INTO identidade.papel_permissoes (organizacao_id, papel_id, permissao)
         SELECT $1, p.id, $3 FROM identidade.papeis p WHERE p.organizacao_id = $1 AND p.codigo = $2
         ON CONFLICT DO NOTHING`,
        [ctx.organizacaoId, d.perfil, d.permissao],
      );
      await registrar(c, { organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId, acao: 'perfil_permissao_ligada', alvoTipo: 'perfil', alvoId: d.perfil, dados: { permissao: d.permissao } });
      mudancas++;
    }
    for (const a of atuais) {
      if (a.perfil === PERFIL_GESTOR || !controladas.has(a.permissao) || desejadoSet.has(chave(a))) continue;
      await c.query(
        `DELETE FROM identidade.papel_permissoes pp USING identidade.papeis p
          WHERE pp.organizacao_id = $1 AND p.id = pp.papel_id AND p.organizacao_id = pp.organizacao_id
            AND p.codigo = $2 AND pp.permissao = $3`,
        [ctx.organizacaoId, a.perfil, a.permissao],
      );
      await registrar(c, { organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId, acao: 'perfil_permissao_desligada', alvoTipo: 'perfil', alvoId: a.perfil, dados: { permissao: a.permissao } });
      mudancas++;
    }
    return mudancas;
  });
}
