import type pg from 'pg';
import { comOrganizacao } from '../nucleo/db';
import { ErroValidacao } from '../nucleo/erros';
import { exigir, type Contexto } from '../autorizacao/permissoes';
import { registrar } from '../auditoria/registro';

const TAMANHO_MAXIMO = 2 * 1024 * 1024;
const COR = /^#[0-9a-f]{6}$/;

export type MarcaSite = { logo: Buffer; logoTipo: string; corPrincipal: string; corDestaque: string };

/** Só o gestor do sistema troca a logomarca (sistema.configurar). */
export async function salvarMarca(
  pool: pg.Pool, ctx: Contexto,
  p: { logo: Buffer; logoTipo: string; corPrincipal: string; corDestaque: string },
): Promise<void> {
  if (!['image/png', 'image/jpeg'].includes(p.logoTipo)) throw new ErroValidacao('A logomarca deve ser PNG ou JPG');
  if (p.logo.length === 0 || p.logo.length > TAMANHO_MAXIMO) throw new ErroValidacao('A logomarca deve ter até 2 MB');
  if (!COR.test(p.corPrincipal) || !COR.test(p.corDestaque)) throw new ErroValidacao('Não foi possível extrair as cores da logomarca');
  await comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'sistema.configurar');
    await c.query(
      `INSERT INTO servicos.marca_organizacao (organizacao_id, logo, logo_tipo, cor_principal, cor_destaque, atualizado_por, atualizado_em)
       VALUES ($1, $2, $3, $4, $5, $6, now())
       ON CONFLICT (organizacao_id) DO UPDATE
         SET logo = EXCLUDED.logo, logo_tipo = EXCLUDED.logo_tipo, cor_principal = EXCLUDED.cor_principal,
             cor_destaque = EXCLUDED.cor_destaque, atualizado_por = EXCLUDED.atualizado_por, atualizado_em = now()`,
      [ctx.organizacaoId, p.logo, p.logoTipo, p.corPrincipal, p.corDestaque, ctx.usuarioId],
    );
    await registrar(c, { organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId, acao: 'logomarca_trocada', alvoTipo: 'organizacao', alvoId: ctx.organizacaoId, dados: { cor_principal: p.corPrincipal, cor_destaque: p.corDestaque } });
  });
}

/** Logomarca e cores do site. Visual, não é dado pessoal: qualquer visitante pode ver. */
export async function lerMarca(pool: pg.Pool, organizacaoId: string): Promise<MarcaSite | null> {
  const r = await comOrganizacao(pool, organizacaoId, (c) =>
    c.query('SELECT logo, logo_tipo, cor_principal, cor_destaque FROM servicos.marca_organizacao WHERE organizacao_id = $1', [organizacaoId]),
  );
  const l = r.rows[0];
  return l ? { logo: l.logo as Buffer, logoTipo: l.logo_tipo as string, corPrincipal: l.cor_principal as string, corDestaque: l.cor_destaque as string } : null;
}
