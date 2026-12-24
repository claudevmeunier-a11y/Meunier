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
      `SELECT pa.id AS participacao_id, u.id AS usuario_id, u.email, u.nome, pa.ativo, pa.criado_em,
              COALESCE(array_agg(p.codigo ORDER BY p.codigo) FILTER (WHERE p.codigo IS NOT NULL), '{}') AS papeis,
              COALESCE((SELECT json_agg(json_build_object('id', un.id, 'identificador', un.identificador, 'tipo', v.tipo) ORDER BY un.identificador)
                          FROM cadastro.vinculos v JOIN cadastro.unidades un ON un.organizacao_id = v.organizacao_id AND un.id = v.unidade_id
                         WHERE v.organizacao_id = $1 AND v.usuario_id = u.id AND v.fim IS NULL), '[]') AS unidades
         FROM identidade.participacoes pa
         JOIN identidade.usuarios u ON u.id = pa.usuario_id
         LEFT JOIN identidade.participacao_papeis pr ON pr.organizacao_id = pa.organizacao_id AND pr.participacao_id = pa.id
         LEFT JOIN identidade.papeis p ON p.organizacao_id = pr.organizacao_id AND p.id = pr.papel_id
        WHERE pa.organizacao_id = $1 AND pa.excluido_em IS NULL
        GROUP BY pa.id, u.id, u.email, u.nome, pa.ativo, pa.criado_em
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
      (await c.query('SELECT 1 FROM identidade.participacoes WHERE organizacao_id = $1 AND usuario_id = $2 AND excluido_em IS NULL', [ctx.organizacaoId, existente.id])).rowCount,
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

/** Editar dados de acesso de outra pessoa é só do Gestor do sistema. */
/** Usuários desta organização com permissão de Gestor do sistema (sistema.configurar). */
export async function usuariosGestores(c: pg.PoolClient, organizacaoId: string): Promise<Set<string>> {
  const r = await c.query(
    `SELECT DISTINCT pa.usuario_id FROM identidade.participacoes pa
       JOIN identidade.participacao_papeis_vigentes pr ON pr.organizacao_id = pa.organizacao_id AND pr.participacao_id = pa.id
       JOIN identidade.papel_permissoes pp ON pp.organizacao_id = pr.organizacao_id AND pp.papel_id = pr.papel_id
      WHERE pa.organizacao_id = $1 AND pa.excluido_em IS NULL AND pp.permissao = 'sistema.configurar'`, [organizacaoId]);
  return new Set(r.rows.map((l) => l.usuario_id as string));
}

/**
 * Editar nome/e-mail e gerar senha temporária: basta gerenciar usuários (Administrativo).
 * Conta de Gestor do sistema só é editada por outro Gestor do sistema.
 */
async function exigirEdicao(c: pg.PoolClient, ctx: Contexto, usuarioAlvo: string): Promise<void> {
  await exigir(c, ctx, 'usuarios.gerenciar');
  if ((await usuariosGestores(c, ctx.organizacaoId)).has(usuarioAlvo)) await exigir(c, ctx, 'sistema.configurar');
}

export type PessoaEditavel = { participacaoId: string; usuarioId: string; nome: string; email: string; ativo: boolean; papeis: string[]; propria: boolean };

async function buscarPessoa(c: pg.PoolClient, ctx: Contexto, participacaoId: string, travar = false): Promise<Omit<PessoaEditavel, 'papeis'> | null> {
  const l = (await c.query(
    `SELECT pa.id, pa.ativo, u.id AS usuario_id, u.nome, u.email FROM identidade.participacoes pa
       JOIN identidade.usuarios u ON u.id = pa.usuario_id
      WHERE pa.organizacao_id = $1 AND pa.id = $2 AND pa.excluido_em IS NULL ${travar ? 'FOR UPDATE OF u' : ''}`,
    [ctx.organizacaoId, participacaoId],
  )).rows[0];
  return l ? { participacaoId: l.id, usuarioId: l.usuario_id, nome: l.nome, email: l.email, ativo: l.ativo, propria: l.usuario_id === ctx.usuarioId } : null;
}

/** Dados para a tela de edição. Null quando a pessoa não é desta organização. */
export async function pessoaParaEdicao(pool: pg.Pool, ctx: Contexto, participacaoId: string): Promise<PessoaEditavel | null> {
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'usuarios.gerenciar');
    const p = await buscarPessoa(c, ctx, participacaoId);
    if (!p) return null;
    await exigirEdicao(c, ctx, p.usuarioId);
    const papeis = (await c.query(
      `SELECT p.nome FROM identidade.participacao_papeis pr JOIN identidade.papeis p ON p.organizacao_id = pr.organizacao_id AND p.id = pr.papel_id
        WHERE pr.organizacao_id = $1 AND pr.participacao_id = $2 ORDER BY p.nome`, [ctx.organizacaoId, participacaoId])).rows.map((r) => r.nome as string);
    return { ...p, papeis };
  });
}

/**
 * Corrige nome e e-mail de acesso. Trocar o e-mail encerra as sessões da pessoa (menos as do próprio gestor)
 * e invalida links de redefinição já enviados ao endereço antigo.
 */
export async function editarPessoa(pool: pg.Pool, ctx: Contexto, participacaoId: string, dados: { nome: string; email: string }): Promise<void> {
  const nome = dados.nome.trim();
  const email = dados.email.trim().toLowerCase();
  if (nome.length < 2 || nome.length > 120) throw new ErroValidacao('Informe o nome (de 2 a 120 caracteres)');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 200) throw new ErroValidacao('Informe um e-mail válido');
  await comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await c.query("SELECT set_config('app.food_truck_notificacao', 'administracao', true)");
    await exigir(c, ctx, 'usuarios.gerenciar');
    const p = await buscarPessoa(c, ctx, participacaoId, true);
    if (p) await exigirEdicao(c, ctx, p.usuarioId);
    if (!p) throw new ErroValidacao('Pessoa não encontrada nesta organização');
    if (p.nome === nome && p.email === email) return;
    if (p.email !== email) {
      if ((await c.query('SELECT 1 FROM identidade.usuarios WHERE email = $1 AND id <> $2', [email, p.usuarioId])).rowCount) {
        throw new ErroValidacao('Este e-mail já é usado por outra conta');
      }
      await c.query('UPDATE identidade.redefinicoes_senha SET usado_em = now() WHERE usuario_id = $1 AND usado_em IS NULL', [p.usuarioId]);
      if (!p.propria) await c.query('UPDATE identidade.sessoes SET revogada_em = now() WHERE usuario_id = $1 AND revogada_em IS NULL', [p.usuarioId]);
    }
    await c.query('UPDATE identidade.usuarios SET nome = $2, email = $3 WHERE id = $1', [p.usuarioId, nome, email]);
    await registrar(c, {
      organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId, acao: 'pessoa_editada', alvoTipo: 'participacao', alvoId: participacaoId,
      dados: { anterior: { nome: p.nome, email: p.email }, novo: { nome, email } },
    });
  });
}

/** Gera nova senha temporária, devolvida UMA vez. A senha atual deixa de valer. Não vale para a própria conta. */
export async function novaSenhaTemporaria(pool: pg.Pool, ctx: Contexto, participacaoId: string): Promise<string> {
  const p = await comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'usuarios.gerenciar');
    const p = await buscarPessoa(c, ctx, participacaoId);
    if (p) await exigirEdicao(c, ctx, p.usuarioId);
    return p;
  });
  if (!p) throw new ErroValidacao('Pessoa não encontrada nesta organização');
  if (p.propria) throw new ErroValidacao('Para trocar a sua própria senha, use Meu perfil');
  return emitirSenhaTemporaria(pool, ctx, p.usuarioId);
}
