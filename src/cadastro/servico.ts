import type pg from 'pg';
import { comOrganizacao } from '../nucleo/db';
import { ErroValidacao } from '../nucleo/erros';
import { exigir, type Contexto } from '../autorizacao/permissoes';
import { registrar } from '../auditoria/registro';

export const TIPOS_UNIDADE = ['lote', 'casa', 'apartamento', 'sala', 'loja', 'outro'] as const;
export const TIPOS_VINCULO = ['proprietario', 'morador', 'locatario'] as const;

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
    await exigir(c, ctx, 'cadastro.gerenciar');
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
  d: { unidadeId: string; email: string; tipo: string },
): Promise<string> {
  if (!(TIPOS_VINCULO as readonly string[]).includes(d.tipo)) throw new ErroValidacao('Tipo de vínculo inválido');
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'cadastro.gerenciar');
    const pessoa = (
      await c.query(
        `SELECT u.id FROM identidade.usuarios u
           JOIN identidade.participacoes pa ON pa.usuario_id = u.id AND pa.organizacao_id = $1
          WHERE u.email = $2 AND pa.ativo`,
        [ctx.organizacaoId, d.email.trim().toLowerCase()],
      )
    ).rows[0];
    if (!pessoa) throw new ErroValidacao('Pessoa não é participante ativa desta organização');
    try {
      const id = (
        await c.query(
          `INSERT INTO cadastro.vinculos (organizacao_id, unidade_id, usuario_id, tipo)
           VALUES ($1, $2, $3, $4) RETURNING id`,
          [ctx.organizacaoId, d.unidadeId, pessoa.id, d.tipo],
        )
      ).rows[0].id;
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
    const r = await c.query(
      'UPDATE cadastro.vinculos SET fim = current_date WHERE organizacao_id = $1 AND id = $2 AND fim IS NULL',
      [ctx.organizacaoId, vinculoId],
    );
    if (!r.rowCount) throw new ErroValidacao('Vínculo não encontrado ou já encerrado');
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
