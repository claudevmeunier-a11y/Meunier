import type pg from 'pg';
import { comOrganizacao } from '../nucleo/db';
import { ErroAutorizacao, ErroValidacao } from '../nucleo/erros';
import { exigir, type Contexto } from '../autorizacao/permissoes';
import { registrar } from '../auditoria/registro';
import { adicionarParticipante } from './participacoes';
import { criarUsuario } from './servico';
import { emitirSenhaTemporaria, gerarSenhaTemporaria } from './senha_temporaria';

/** Lista as pessoas da organização com seus papéis. Exige usuarios.ver. Sem senhas. */
export async function listarPessoas(pool: pg.Pool, ctx: Contexto) {
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'usuarios.ver');
    return (await c.query(
      `SELECT pa.id AS participacao_id, u.email, u.nome, pa.ativo, pa.criado_em,
              COALESCE(array_agg(p.codigo ORDER BY p.codigo) FILTER (WHERE p.codigo IS NOT NULL), '{}') AS papeis
         FROM identidade.participacoes pa
         JOIN identidade.usuarios u ON u.id = pa.usuario_id
         LEFT JOIN identidade.participacao_papeis pr ON pr.organizacao_id = pa.organizacao_id AND pr.participacao_id = pa.id
         LEFT JOIN identidade.papeis p ON p.organizacao_id = pr.organizacao_id AND p.id = pr.papel_id
        WHERE pa.organizacao_id = $1 AND pa.excluido_em IS NULL
        GROUP BY pa.id, u.email, u.nome, pa.ativo, pa.criado_em
        -- Quem está só no processo de entrada (papel candidato) ainda não tem perfil na associação
        HAVING NOT (COUNT(p.codigo) > 0 AND COUNT(p.codigo) FILTER (WHERE p.codigo <> 'candidato') = 0)
        ORDER BY u.nome`,
      [ctx.organizacaoId],
    )).rows;
  });
}

/** Papéis disponíveis na organização. Exige usuarios.ver. */
export async function listarPapeis(pool: pg.Pool, ctx: Contexto): Promise<{ codigo: string; nome: string }[]> {
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'usuarios.ver');
    // "candidato" (inquilino no processo de entrada) não é perfil: vira vínculo com a unidade
    return (await c.query("SELECT codigo, nome FROM identidade.papeis WHERE organizacao_id = $1 AND codigo <> 'candidato' ORDER BY nome", [ctx.organizacaoId])).rows;
  });
}

/**
 * Cadastra uma pessoa na organização. Se o e-mail já tem conta, só adiciona o vínculo.
 * Se não tem, cria a conta com uma senha temporária, que é devolvida UMA vez para entrega.
 * Exige usuarios.gerenciar. Os papéis são validados pelo banco (segregação de funções).
 */
export async function cadastrarPessoa(
  pool: pg.Pool,
  ctx: Contexto,
  p: { email: string; nome: string; papeis: string[] },
): Promise<{ senhaTemporaria?: string }> {
  const email = p.email.trim().toLowerCase();
  if (!email.includes('@')) throw new ErroValidacao('Informe um e-mail válido');
  if (p.papeis.length === 0) throw new ErroValidacao('Escolha pelo menos um papel');
  await comOrganizacao(pool, ctx.organizacaoId, (c) => exigir(c, ctx, 'usuarios.gerenciar'));

  const existente = (await pool.query('SELECT id FROM identidade.usuarios WHERE email = $1', [email])).rows[0];
  if (existente) {
    const ja = await comOrganizacao(pool, ctx.organizacaoId, async (c) =>
      (await c.query('SELECT 1 FROM identidade.participacoes WHERE organizacao_id = $1 AND usuario_id = $2', [ctx.organizacaoId, existente.id])).rowCount,
    );
    if (ja) throw new ErroValidacao('Esta pessoa já faz parte da organização. Altere os papéis dela na lista.');
  }
  let novo = false;
  if (!existente) {
    if (p.nome.trim().length < 2) throw new ErroValidacao('Informe o nome da pessoa');
    // Senha aleatória forte só para cumprir o cadastro; a temporária é a que vale.
    await criarUsuario(pool, { email, nome: p.nome.trim().slice(0, 120), senha: gerarSenhaTemporaria(24) });
    novo = true;
  }
  await adicionarParticipante(pool, ctx, { email, papeis: p.papeis });
  if (!novo) return {};
  const usuarioId = (await pool.query('SELECT id FROM identidade.usuarios WHERE email = $1', [email])).rows[0].id as string;
  const senhaTemporaria = await emitirSenhaTemporaria(pool, ctx, usuarioId);
  return { senhaTemporaria };
}

/**
 * Troca os papéis de uma participação. Exige usuarios.gerenciar. Não permite tirar o próprio
 * papel de administrador (evita ficar sem acesso). Auditado na mesma transação.
 */
export async function definirPapeis(pool: pg.Pool, ctx: Contexto, participacaoId: string, papeis: string[]): Promise<void> {
  if (papeis.length === 0) throw new ErroValidacao('Escolha pelo menos um papel');
  await comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'usuarios.gerenciar');
    const alvo = (await c.query('SELECT usuario_id FROM identidade.participacoes WHERE organizacao_id = $1 AND id = $2', [ctx.organizacaoId, participacaoId])).rows[0];
    if (!alvo) throw new ErroValidacao('Pessoa não encontrada nesta organização');
    if (alvo.usuario_id === ctx.usuarioId && !papeis.includes('administrador')) {
      throw new ErroAutorizacao('Você não pode remover o seu próprio papel de administrador');
    }
    await c.query('DELETE FROM identidade.participacao_papeis WHERE organizacao_id = $1 AND participacao_id = $2', [ctx.organizacaoId, participacaoId]);
    for (const codigo of papeis) {
      const papel = (await c.query('SELECT id FROM identidade.papeis WHERE organizacao_id = $1 AND codigo = $2', [ctx.organizacaoId, codigo])).rows[0];
      if (!papel) throw new ErroValidacao(`Papel inexistente: ${codigo}`);
      await c.query(
        'INSERT INTO identidade.participacao_papeis (organizacao_id, participacao_id, papel_id) VALUES ($1, $2, $3)',
        [ctx.organizacaoId, participacaoId, papel.id],
      );
    }
    await registrar(c, { organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId, acao: 'papeis_alterados', alvoTipo: 'participacao', alvoId: participacaoId, dados: { papeis } });
  });
}
