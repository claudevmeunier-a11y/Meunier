import type pg from 'pg';
import { comOrganizacao } from '../nucleo/db';
import { ErroValidacao } from '../nucleo/erros';
import { exigir, type Contexto } from '../autorizacao/permissoes';
import { registrar } from '../auditoria/registro';

export const TIPOS_UNIDADE = ['lote', 'casa', 'apartamento', 'sala', 'loja', 'outro'] as const;
export const TIPOS_VINCULO = ['proprietario', 'morador', 'locatario'] as const;

/** Nomes que aparecem na tela. O código guarda o tipo; a tela mostra o rótulo. */
export const ROTULO_VINCULO: Record<(typeof TIPOS_VINCULO)[number], string> = {
  proprietario: 'Proprietário',
  morador: 'Morador',
  locatario: 'Locatário',
};

export type Unidade = {
  id: string;
  identificador: string;
  tipo: string;
  agrupamento: string | null;
  numero: string | null;
  logradouro: string | null;
  complemento: string | null;
  ativa: boolean;
};

export type VinculoUnidade = { vinculoId: string; unidade: Unidade; tipo: string };

const texto = (v: unknown, max: number): string | null => {
  const t = typeof v === 'string' ? v.trim() : '';
  if (t.length > max) throw new ErroValidacao(`Texto com mais de ${max} caracteres`);
  return t || null;
};

const mapearUnidade = (l: Record<string, any>): Unidade => ({
  id: l.id,
  identificador: l.identificador,
  tipo: l.tipo,
  agrupamento: l.agrupamento,
  numero: l.numero,
  logradouro: l.logradouro,
  complemento: l.complemento,
  ativa: !l.desativada_em,
});

/** Cadastra uma unidade. Exige cadastro.gerenciar. O identificador é permanente e único na organização. */
export async function criarUnidade(
  pool: pg.Pool,
  ctx: Contexto,
  d: { identificador: string; tipo: string; agrupamento?: string; numero?: string; logradouro?: string; cep?: string },
): Promise<string> {
  const identificador = texto(d.identificador, 40);
  if (!identificador) throw new ErroValidacao('Identificador da unidade é obrigatório');
  if (d.cep && !/^[0-9]{5}-?[0-9]{3}$/.test(d.cep)) throw new ErroValidacao('CEP inválido (use 00000-000)');
  if (!(TIPOS_UNIDADE as readonly string[]).includes(d.tipo)) throw new ErroValidacao('Tipo de unidade inválido');
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'unidades.dados');
    const existe = await c.query('SELECT 1 FROM cadastro.unidades WHERE organizacao_id = $1 AND identificador = $2', [ctx.organizacaoId, identificador]);
    if (existe.rowCount) throw new ErroValidacao('Já existe unidade com este identificador');
    const id = (
      await c.query(
        `INSERT INTO cadastro.unidades (organizacao_id, identificador, tipo, agrupamento, numero, logradouro, cep)
         VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
        [ctx.organizacaoId, identificador, d.tipo, texto(d.agrupamento, 60), texto(d.numero, 20), texto(d.logradouro, 200), texto(d.cep, 9)],
      )
    ).rows[0].id;
    await registrar(c, { organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId, acao: 'unidade_criada', alvoTipo: 'unidade', alvoId: id });
    return id;
  });
}

/** Liga uma pessoa participante da organização a uma unidade. Exige cadastro.gerenciar. */
export async function vincularPessoa(
  pool: pg.Pool,
  ctx: Contexto,
  d: { unidadeId: string; email: string; tipo: string; responsavel?: boolean },
): Promise<string> {
  if (!(TIPOS_VINCULO as readonly string[]).includes(d.tipo)) throw new ErroValidacao('Tipo de vínculo inválido');
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'cadastro.gerenciar');
    const pessoa = (
      await c.query(
        `SELECT u.id AS usuario_id, pa.id AS participacao_id FROM identidade.usuarios u
           JOIN identidade.participacoes pa ON pa.usuario_id = u.id AND pa.organizacao_id = $1
          WHERE u.email = $2 AND pa.ativo`,
        [ctx.organizacaoId, d.email.trim().toLowerCase()],
      )
    ).rows[0];
    if (!pessoa) throw new ErroValidacao('Pessoa não é participante ativa desta organização');
    try {
      // Só um responsável ativo por unidade: o novo marcado troca o anterior.
      if (d.responsavel) {
        await c.query('UPDATE cadastro.vinculos SET responsavel = false WHERE organizacao_id = $1 AND unidade_id = $2 AND responsavel AND fim IS NULL', [ctx.organizacaoId, d.unidadeId]);
      }
      const id = (
        await c.query(
          `INSERT INTO cadastro.vinculos (organizacao_id, unidade_id, usuario_id, tipo, responsavel)
           VALUES ($1, $2, $3, $4, $5) RETURNING id`,
          [ctx.organizacaoId, d.unidadeId, pessoa.usuario_id, d.tipo, Boolean(d.responsavel)],
        )
      ).rows[0].id;
      if (d.tipo === 'morador') await ajustarPapelMorador(c, ctx, pessoa.participacao_id, pessoa.usuario_id, true);
      await registrar(c, { organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId, acao: 'vinculo_criado', alvoTipo: 'vinculo', alvoId: id, dados: { unidadeId: d.unidadeId, tipo: d.tipo } });
      return id;
    } catch (erro) {
      if ((erro as { code?: string }).code === '23505') throw new ErroValidacao('Esta pessoa já tem este vínculo ativo com a unidade');
      throw erro;
    }
  });
}

/** Encerra um vínculo (não apaga o histórico). Exige cadastro.gerenciar. */
export async function encerrarVinculo(pool: pg.Pool, ctx: Contexto, vinculoId: string): Promise<void> {
  await comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'cadastro.gerenciar');
    const v = (
      await c.query(
        `SELECT v.tipo, v.usuario_id, pa.id AS participacao_id FROM cadastro.vinculos v
           LEFT JOIN identidade.participacoes pa ON pa.organizacao_id = v.organizacao_id AND pa.usuario_id = v.usuario_id
          WHERE v.organizacao_id = $1 AND v.id = $2 AND v.fim IS NULL`,
        [ctx.organizacaoId, vinculoId],
      )
    ).rows[0];
    if (!v) throw new ErroValidacao('Vínculo não encontrado ou já encerrado');
    await c.query("UPDATE cadastro.vinculos SET fim = (now() AT TIME ZONE 'America/Sao_Paulo')::date WHERE organizacao_id = $1 AND id = $2", [ctx.organizacaoId, vinculoId]);
    if (v.tipo === 'morador' && v.participacao_id) {
      await ajustarPapelMorador(c, ctx, v.participacao_id, v.usuario_id, false);
    }
    await registrar(c, { organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId, acao: 'vinculo_encerrado', alvoTipo: 'vinculo', alvoId: vinculoId });
  });
}

/** Unidades da própria pessoa, com vínculos ativos. Exige portal.acessar. Nunca lista unidades de outras pessoas. */
export async function minhasUnidades(pool: pg.Pool, ctx: Contexto): Promise<VinculoUnidade[]> {
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'portal.acessar');
    const r = await c.query(
      `SELECT v.id AS vinculo_id, v.tipo AS vinculo_tipo, un.*
         FROM cadastro.vinculos v
         JOIN cadastro.unidades un ON un.organizacao_id = v.organizacao_id AND un.id = v.unidade_id
        WHERE v.organizacao_id = $1 AND v.usuario_id = $2 AND v.fim IS NULL AND un.desativada_em IS NULL
        ORDER BY un.identificador`,
      [ctx.organizacaoId, ctx.usuarioId],
    );
    return r.rows.map((l) => ({ vinculoId: l.vinculo_id, tipo: l.vinculo_tipo, unidade: mapearUnidade(l) }));
  });
}

/** Lista de unidades com vínculos ativos, para a administração. Exige cadastro.gerenciar. */
/**
 * Quantas unidades a associação tem cadastradas e ativas. Serve de divisor nos
 * indicadores por unidade. Não exige permissão de cadastro: quem já passou pela
 * checagem do painel só precisa do número, não da lista.
 */
export async function contarUnidades(pool: pg.Pool, ctx: Contexto): Promise<number> {
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    const r = await c.query(
      'SELECT count(*)::int AS total FROM cadastro.unidades WHERE organizacao_id = $1 AND desativada_em IS NULL',
      [ctx.organizacaoId],
    );
    return (r.rows[0]?.total as number) ?? 0;
  });
}

export async function listarUnidadesAdmin(
  pool: pg.Pool,
  ctx: Contexto,
): Promise<{ unidade: Unidade; vinculos: { vinculoId: string; tipo: string; email: string }[] }[]> {
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'cadastro.gerenciar');
    const unidades = (await c.query('SELECT * FROM cadastro.unidades WHERE organizacao_id = $1 ORDER BY identificador', [ctx.organizacaoId])).rows;
    const vinculos = (
      await c.query(
        `SELECT v.id, v.unidade_id, v.tipo, u.email FROM cadastro.vinculos v
           JOIN identidade.usuarios u ON u.id = v.usuario_id
          WHERE v.organizacao_id = $1 AND v.fim IS NULL`,
        [ctx.organizacaoId],
      )
    ).rows;
    return unidades.map((l) => ({
      unidade: mapearUnidade(l),
      vinculos: vinculos.filter((v) => v.unidade_id === l.id).map((v) => ({ vinculoId: v.id, tipo: v.tipo, email: v.email })),
    }));
  });
}

/**
 * Acesso ao portal do morador = papel "morador" na participação.
 * Ligado ao registrar um vínculo de morador; desligado quando não sobra nenhum morador ativo.
 * Proprietário ou inquilino que não mora não recebe esse papel.
 */
async function ajustarPapelMorador(c: pg.PoolClient, ctx: Contexto, participacaoId: string, usuarioId: string, ligar: boolean): Promise<void> {
  const papel = (await c.query('SELECT id FROM identidade.papeis WHERE organizacao_id = $1 AND codigo = $2', [ctx.organizacaoId, 'morador'])).rows[0];
  if (!papel) throw new ErroValidacao('Papel morador não existe nesta organização');
  if (ligar) {
    await c.query(
      `INSERT INTO identidade.participacao_papeis (organizacao_id, participacao_id, papel_id)
       VALUES ($1, $2, $3) ON CONFLICT DO NOTHING`,
      [ctx.organizacaoId, participacaoId, papel.id],
    );
    return;
  }
  const ainda = (await c.query(
    `SELECT count(*)::int AS n FROM cadastro.vinculos
      WHERE organizacao_id = $1 AND usuario_id = $2 AND tipo = 'morador' AND fim IS NULL`,
    [ctx.organizacaoId, usuarioId],
  )).rows[0].n;
  if (ainda === 0) {
    await c.query(
      'DELETE FROM identidade.participacao_papeis WHERE organizacao_id = $1 AND participacao_id = $2 AND papel_id = $3',
      [ctx.organizacaoId, participacaoId, papel.id],
    );
  }
}
