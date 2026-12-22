import type pg from 'pg';
import { comOrganizacao } from '../nucleo/db';
import { ErroValidacao } from '../nucleo/erros';
import type { Contexto } from '../autorizacao/permissoes';
import { registrar } from '../auditoria/registro';
import { tipoDocumentoReal } from '../servicos/servico';

const TAMANHO_MAXIMO = 5 * 1024 * 1024;

/** Guarda a foto do próprio perfil. Só imagem (JPEG, PNG ou WebP), até 5 MB. */
export async function salvarFotoPerfil(pool: pg.Pool, ctx: Contexto, dados: Buffer): Promise<void> {
  if (dados.length === 0) throw new ErroValidacao('Escolha a foto do perfil');
  if (dados.length > TAMANHO_MAXIMO) throw new ErroValidacao('A foto deve ter até 5 MB');
  const tipo = tipoDocumentoReal(dados);
  if (!tipo || !tipo.startsWith('image/')) throw new ErroValidacao('A foto deve ser JPEG, PNG ou WebP');
  await comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await c.query("SELECT set_config('app.food_truck_notificacao', 'fornecedor', true)");
    await c.query('UPDATE identidade.usuarios SET foto_perfil = $2, foto_perfil_tipo = $3 WHERE id = $1', [ctx.usuarioId, dados, tipo]);
    await registrar(c, { organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId, acao: 'foto_perfil_enviada', alvoTipo: 'usuario', alvoId: ctx.usuarioId, dados: {} });
  });
}

/** Remove a foto do próprio perfil. */
export async function removerFotoPerfil(pool: pg.Pool, ctx: Contexto): Promise<void> {
  await comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await c.query("SELECT set_config('app.food_truck_notificacao', 'fornecedor', true)");
    await c.query('UPDATE identidade.usuarios SET foto_perfil = NULL, foto_perfil_tipo = NULL WHERE id = $1', [ctx.usuarioId]);
    await registrar(c, { organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId, acao: 'foto_perfil_removida', alvoTipo: 'usuario', alvoId: ctx.usuarioId, dados: {} });
  });
}

/** Foto do próprio perfil (somente a da conta logada). */
export async function lerFotoPerfil(pool: pg.Pool, usuarioId: string): Promise<{ tipo: string; dados: Buffer } | null> {
  const r = await pool.query('SELECT foto_perfil, foto_perfil_tipo FROM identidade.usuarios WHERE id = $1 AND foto_perfil IS NOT NULL', [usuarioId]);
  const l = r.rows[0];
  return l ? { tipo: l.foto_perfil_tipo as string, dados: l.foto_perfil as Buffer } : null;
}

/** Endereço da foto do perfil para o cabeçalho (com versão para não reaproveitar cache antigo), ou null sem foto. */
export async function urlFotoPerfil(pool: pg.Pool, usuarioId: string): Promise<string | null> {
  const r = await pool.query('SELECT foto_perfil IS NOT NULL AS tem FROM identidade.usuarios WHERE id = $1', [usuarioId]);
  return r.rows[0]?.tem ? `/meu-perfil/foto?v=${Date.now()}` : null;
}
