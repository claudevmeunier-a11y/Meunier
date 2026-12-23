import { randomInt } from 'node:crypto';
import { senhaValida, validarSenhaNova } from './politica_senha';
import type pg from 'pg';
import { comOrganizacao } from '../nucleo/db';
import { ErroValidacao } from '../nucleo/erros';
import { exigir, type Contexto } from '../autorizacao/permissoes';
import { registrar } from '../auditoria/registro';
import { hashSenha } from '../seguranca/cripto';

/** Sem caracteres parecidos (0/O, 1/l/I) para facilitar a leitura no papel. */
const ALFABETO = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';

export function gerarSenhaTemporaria(tamanho = 12): string {
  let senha = '';
  // Repete até cumprir a regra única (letras e números), o que quase sempre ocorre na primeira tentativa.
  do { senha = ''; for (let i = 0; i < tamanho; i++) senha += ALFABETO[randomInt(ALFABETO.length)]; } while (!senhaValida(senha));
  return senha;
}

async function confirmarVinculo(c: pg.PoolClient, orgId: string, usuarioId: string): Promise<void> {
  const v = (
    await c.query('SELECT 1 FROM identidade.participacoes WHERE organizacao_id = $1 AND usuario_id = $2 AND ativo', [orgId, usuarioId])
  ).rows[0];
  if (!v) throw new ErroValidacao('Usuário não pertence a esta organização');
}

/**
 * Gera uma senha aleatória para o morador e a devolve UMA vez (para impressão).
 * O banco guarda só o hash. O morador deve trocá-la no primeiro acesso.
 */
export async function emitirSenhaTemporaria(pool: pg.Pool, ctx: Contexto, usuarioId: string, diasValidade = 7): Promise<string> {
  const senha = gerarSenhaTemporaria();
  const hash = await hashSenha(senha);
  await comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'usuarios.gerenciar');
    await confirmarVinculo(c, ctx.organizacaoId, usuarioId);
    await c.query(
      `UPDATE identidade.usuarios
          SET senha_hash = $2, troca_senha_obrigatoria = true,
              senha_temporaria_expira_em = now() + make_interval(days => $3::int),
              senha_temporaria_entregue_em = NULL
        WHERE id = $1`,
      [usuarioId, hash, diasValidade],
    );
    await c.query('UPDATE identidade.sessoes SET revogada_em = now() WHERE usuario_id = $1 AND revogada_em IS NULL', [usuarioId]);
    await registrar(c, { organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId, acao: 'senha_temporaria_emitida', alvoTipo: 'usuario', alvoId: usuarioId });
  });
  return senha;
}

/** Registra que o envelope com a senha foi entregue ao morador. */
export async function registrarEntregaSenha(pool: pg.Pool, ctx: Contexto, usuarioId: string): Promise<void> {
  await comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'usuarios.gerenciar');
    await confirmarVinculo(c, ctx.organizacaoId, usuarioId);
    await c.query('UPDATE identidade.usuarios SET senha_temporaria_entregue_em = now() WHERE id = $1', [usuarioId]);
    await registrar(c, { organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId, acao: 'senha_temporaria_entregue', alvoTipo: 'usuario', alvoId: usuarioId });
  });
}

/** O morador cria a própria senha no primeiro acesso. Só vale se houver troca pendente. Encerra todas as sessões. */
export async function definirSenhaPropria(pool: pg.Pool, usuarioId: string, novaSenha: string): Promise<void> {
  validarSenhaNova(novaSenha);
  const hash = await hashSenha(novaSenha);
  const r = await pool.query(
    `UPDATE identidade.usuarios
        SET senha_hash = $2, troca_senha_obrigatoria = false, senha_temporaria_expira_em = NULL
      WHERE id = $1 AND troca_senha_obrigatoria
      RETURNING id`,
    [usuarioId, hash],
  );
  if (r.rowCount === 0) throw new ErroValidacao('Não há troca de senha pendente');
  await pool.query('UPDATE identidade.sessoes SET revogada_em = now() WHERE usuario_id = $1 AND revogada_em IS NULL', [usuarioId]);
}
