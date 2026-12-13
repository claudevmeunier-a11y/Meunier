import type pg from 'pg';
import { transacao } from '../nucleo/db';
import { ErroValidacao } from '../nucleo/erros';
import { registrar } from '../auditoria/registro';
import { aplicarModelosDePapeis } from '../identidade/modelos';

/**
 * Operações de plataforma (super admin). Devem ser executadas com a conexão
 * DATABASE_PLATAFORMA_URL, que não tem acesso a dados pessoais.
 */

export async function criarOrganizacao(
  pool: pg.Pool,
  p: { slug: string; nome: string; administradorEmail: string },
): Promise<string> {
  return transacao(pool, async (c) => {
    const orgId = (
      await c.query('INSERT INTO plataforma.organizacoes (slug, nome) VALUES ($1, $2) RETURNING id', [p.slug, p.nome])
    ).rows[0].id as string;

    await aplicarModelosDePapeis(c, orgId);

    const usuario = (
      await c.query('SELECT id FROM identidade.usuarios WHERE email = $1', [p.administradorEmail.trim().toLowerCase()])
    ).rows[0];
    if (!usuario) throw new ErroValidacao('Administrador inicial não cadastrado');

    const participacaoId = (
      await c.query(
        'INSERT INTO identidade.participacoes (organizacao_id, usuario_id) VALUES ($1, $2) RETURNING id',
        [orgId, usuario.id],
      )
    ).rows[0].id as string;
    // O administrador inicial recebe administração e diretoria (só consulta). O gestor do sistema é conta externa do proprietário.
    for (const codigo of ['administrador', 'diretoria']) {
      const papel = (
        await c.query('SELECT id FROM identidade.papeis WHERE organizacao_id = $1 AND codigo = $2', [orgId, codigo])
      ).rows[0];
      await c.query(
        'INSERT INTO identidade.participacao_papeis (organizacao_id, participacao_id, papel_id) VALUES ($1, $2, $3)',
        [orgId, participacaoId, papel.id],
      );
    }

    await registrar(c, { organizacaoId: orgId, acao: 'organizacao_criada', alvoTipo: 'organizacao', alvoId: orgId, dados: { slug: p.slug } });
    return orgId;
  });
}

export async function alterarStatusOrganizacao(
  pool: pg.Pool,
  orgId: string,
  status: 'ativa' | 'suspensa' | 'encerrada',
): Promise<void> {
  await transacao(pool, async (c) => {
    await c.query('UPDATE plataforma.organizacoes SET status = $2 WHERE id = $1', [orgId, status]);
    await registrar(c, { organizacaoId: orgId, acao: 'organizacao_status', alvoTipo: 'organizacao', alvoId: orgId, dados: { status } });
  });
}

/** Habilita ou desabilita um módulo. A desabilitação preserva os dados. */
export async function definirModulo(pool: pg.Pool, orgId: string, modulo: string, habilitado: boolean): Promise<void> {
  await transacao(pool, async (c) => {
    await c.query(
      `INSERT INTO plataforma.modulos_organizacao (organizacao_id, modulo, habilitado) VALUES ($1, $2, $3)
       ON CONFLICT (organizacao_id, modulo) DO UPDATE SET habilitado = EXCLUDED.habilitado, atualizado_em = now()`,
      [orgId, modulo, habilitado],
    );
    await registrar(c, { organizacaoId: orgId, acao: 'modulo_alterado', alvoTipo: 'modulo', alvoId: modulo, dados: { habilitado } });
  });
}

export async function criarLicenca(
  pool: pg.Pool,
  p: {
    organizacaoId: string;
    tipo: 'plano' | 'especial' | 'avulsa';
    plano?: string;
    modulos?: string[];
    validaDe: string;
    validaAte?: string | null;
  },
): Promise<string> {
  return transacao(pool, async (c) => {
    const licencaId = (
      await c.query(
        `INSERT INTO plataforma.licencas (organizacao_id, tipo, plano, valida_de, valida_ate)
         VALUES ($1, $2, $3, $4, $5) RETURNING id`,
        [p.organizacaoId, p.tipo, p.plano ?? null, p.validaDe, p.validaAte ?? null],
      )
    ).rows[0].id as string;
    for (const modulo of p.modulos ?? []) {
      await c.query(
        'INSERT INTO plataforma.licenca_modulos (organizacao_id, licenca_id, modulo) VALUES ($1, $2, $3)',
        [p.organizacaoId, licencaId, modulo],
      );
    }
    await registrar(c, { organizacaoId: p.organizacaoId, acao: 'licenca_criada', alvoTipo: 'licenca', alvoId: licencaId, dados: { tipo: p.tipo, plano: p.plano ?? null } });
    return licencaId;
  });
}

/** Verifica se um módulo está ativo para a organização (consulta única ao banco). */
export async function moduloAtivo(c: pg.PoolClient, orgId: string, modulo: string): Promise<boolean> {
  const r = await c.query('SELECT plataforma.modulo_ativo($1, $2) AS ativo', [orgId, modulo]);
  return r.rows[0].ativo === true;
}
