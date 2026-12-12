import { randomInt } from 'node:crypto';
import type pg from 'pg';
import { comOrganizacao } from '../nucleo/db';
import { ErroValidacao } from '../nucleo/erros';
import { hashToken } from '../seguranca/cripto';
import { registrar } from '../auditoria/registro';
import { criarUsuario } from './servico';

const MINUTOS_CODIGO = 15;
const MAX_TENTATIVAS = 5;

const chave = (organizacaoId: string, email: string, codigo: string) => hashToken(`${organizacaoId}:${email.trim().toLowerCase()}:${codigo}`);

/**
 * Passo 1: envia o código de 6 dígitos ao e-mail. Se o e-mail não puder ser enviado, nada fica guardado.
 * Se o e-mail já tem conta, não envia nada e não revela isso à pessoa.
 */
export async function iniciarCadastroCandidato(
  pool: pg.Pool,
  organizacaoId: string,
  email: string,
  enviar: (codigo: string) => Promise<void>,
): Promise<void> {
  const mail = email.trim().toLowerCase();
  if (!mail.includes('@')) throw new ErroValidacao('E-mail inválido');
  const jaExiste = (await pool.query('SELECT 1 FROM identidade.usuarios WHERE email = $1', [mail])).rows.length > 0;
  if (jaExiste) return;

  const codigo = String(randomInt(0, 1_000_000)).padStart(6, '0');
  await comOrganizacao(pool, organizacaoId, async (c) => {
    await c.query('DELETE FROM identidade.cadastros_candidato_pendentes WHERE organizacao_id = $1 AND email = $2', [organizacaoId, mail]);
    await c.query(
      `INSERT INTO identidade.cadastros_candidato_pendentes (organizacao_id, email, codigo_hash, expira_em)
       VALUES ($1, $2, $3, now() + make_interval(mins => $4))`,
      [organizacaoId, mail, chave(organizacaoId, mail, codigo), MINUTOS_CODIGO],
    );
  });
  try {
    await enviar(codigo);
  } catch {
    await comOrganizacao(pool, organizacaoId, (c) =>
      c.query('DELETE FROM identidade.cadastros_candidato_pendentes WHERE organizacao_id = $1 AND email = $2', [organizacaoId, mail]),
    );
    throw new ErroValidacao('Não foi possível enviar o código. Tente novamente em instantes.');
  }
}

/**
 * Passo 2: confere o código, cria a conta com senha e liga a pessoa à organização com o perfil de candidato.
 * A tentativa errada é guardada antes do erro, para contar no limite.
 */
export async function concluirCadastroCandidato(
  pool: pg.Pool,
  organizacaoId: string,
  p: { email: string; codigo: string; nome: string; senha: string },
): Promise<void> {
  const mail = p.email.trim().toLowerCase();
  const resultado = await comOrganizacao(pool, organizacaoId, async (c) => {
    const r = (await c.query(
      `SELECT id, codigo_hash, expira_em > now() AS valido, tentativas FROM identidade.cadastros_candidato_pendentes
        WHERE organizacao_id = $1 AND email = $2`,
      [organizacaoId, mail],
    )).rows[0];
    if (!r || !r.valido) return 'vencido' as const;
    if (r.tentativas >= MAX_TENTATIVAS) return 'limite' as const;
    if (r.codigo_hash !== chave(organizacaoId, mail, p.codigo.trim())) {
      await c.query('UPDATE identidade.cadastros_candidato_pendentes SET tentativas = tentativas + 1 WHERE organizacao_id = $1 AND id = $2', [organizacaoId, r.id]);
      return 'errado' as const;
    }
    await c.query('DELETE FROM identidade.cadastros_candidato_pendentes WHERE organizacao_id = $1 AND id = $2', [organizacaoId, r.id]);
    return 'ok' as const;
  });
  if (resultado === 'vencido') throw new ErroValidacao('Código inválido ou vencido. Peça um novo código.');
  if (resultado === 'limite') throw new ErroValidacao('Muitas tentativas. Peça um novo código.');
  if (resultado === 'errado') throw new ErroValidacao('Código incorreto.');

  let usuarioId: string;
  try {
    usuarioId = await criarUsuario(pool, { email: mail, nome: p.nome.trim(), senha: p.senha });
  } catch (e) {
    if (e instanceof ErroValidacao) throw e;
    throw new ErroValidacao('Não foi possível criar a conta com este e-mail');
  }
  await comOrganizacao(pool, organizacaoId, async (c) => {
    const participacao = (await c.query(
      'INSERT INTO identidade.participacoes (organizacao_id, usuario_id) VALUES ($1, $2) RETURNING id',
      [organizacaoId, usuarioId],
    )).rows[0].id as string;
    await c.query(
      `INSERT INTO identidade.participacao_papeis (organizacao_id, participacao_id, papel_id)
       SELECT $1, $2, p.id FROM identidade.papeis p WHERE p.organizacao_id = $1 AND p.codigo = 'candidato'`,
      [organizacaoId, participacao],
    );
    await registrar(c, { organizacaoId, usuarioId, acao: 'candidato_cadastrado', alvoTipo: 'usuario', alvoId: usuarioId });
  });
}
