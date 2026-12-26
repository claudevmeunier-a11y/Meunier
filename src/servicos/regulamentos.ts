import type pg from 'pg';
import { createHash } from 'node:crypto';
import { comOrganizacao } from '../nucleo/db';
import { ErroValidacao } from '../nucleo/erros';
import { exigir, type Contexto } from '../autorizacao/permissoes';
import { registrar } from '../auditoria/registro';

export const CHAVES_REGULAMENTO = { food_truck: 'Food Truck', areas_comuns: 'Áreas comuns' } as const;
export type ChaveRegulamento = keyof typeof CHAVES_REGULAMENTO;
const TAMANHO_MAXIMO = 5 * 1024 * 1024;

export type RegulamentoInfo = { chave: ChaveRegulamento; arquivoNome: string; atualizadoEm: string };

/** Administração e gestor do sistema enviam ou trocam um regulamento (regulamentos.gerenciar). */
export async function salvarRegulamento(
  pool: pg.Pool, ctx: Contexto, p: { chave: string; arquivoNome: string; arquivo: Buffer },
): Promise<void> {
  if (!(p.chave in CHAVES_REGULAMENTO)) throw new ErroValidacao('Documento inválido');
  if (p.arquivo.length === 0) throw new ErroValidacao('Envie o arquivo das Regras de uso');
  if (p.arquivo.length > TAMANHO_MAXIMO) throw new ErroValidacao('O arquivo deve ter até 5 MB');
  if (p.arquivo.subarray(0, 5).toString('latin1') !== '%PDF-') throw new ErroValidacao('As Regras de uso devem ser um PDF');
  const nome = p.arquivoNome.trim().slice(0, 200) || 'regulamento.pdf';
  await comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'regulamentos.gerenciar');
    await c.query(
      `INSERT INTO servicos.regulamentos (organizacao_id, chave, arquivo_nome, arquivo, atualizado_por, atualizado_em)
       VALUES ($1, $2, $3, $4, $5, now())
       ON CONFLICT (organizacao_id, chave) DO UPDATE
         SET arquivo_nome = EXCLUDED.arquivo_nome, arquivo = EXCLUDED.arquivo,
             atualizado_por = EXCLUDED.atualizado_por, atualizado_em = now()`,
      [ctx.organizacaoId, p.chave, nome, p.arquivo, ctx.usuarioId],
    );
    await registrar(c, { organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId, acao: 'regulamento_salvo', alvoTipo: 'regulamento', alvoId: p.chave, dados: { arquivo: nome, sha256: createHash('sha256').update(p.arquivo).digest('hex') } });
  });
}

export async function infoRegulamento(pool: pg.Pool, organizacaoId: string, chave: string): Promise<RegulamentoInfo | null> {
  const r = await comOrganizacao(pool, organizacaoId, (c) =>
    c.query('SELECT chave, arquivo_nome, to_char(atualizado_em, \'DD/MM/YYYY\') AS em FROM servicos.regulamentos WHERE organizacao_id = $1 AND chave = $2', [organizacaoId, chave]),
  );
  const l = r.rows[0];
  return l ? { chave: l.chave as ChaveRegulamento, arquivoNome: l.arquivo_nome as string, atualizadoEm: l.em as string } : null;
}

/** Lê o PDF. Quem pode ler depende da área (food_truck: food_truck.agendar; areas_comuns: portal.acessar). */
export async function lerRegulamento(pool: pg.Pool, ctx: Contexto, chave: string): Promise<{ nome: string; dados: Buffer } | null> {
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    if (chave === 'food_truck') await exigir(c, ctx, 'food_truck.agendar');
    else if (chave === 'areas_comuns') await exigir(c, ctx, 'portal.acessar');
    else throw new ErroValidacao('Documento inválido');
    const r = await c.query('SELECT arquivo_nome, arquivo FROM servicos.regulamentos WHERE organizacao_id = $1 AND chave = $2', [ctx.organizacaoId, chave]);
    const l = r.rows[0];
    return l ? { nome: l.arquivo_nome as string, dados: l.arquivo as Buffer } : null;
  });
}

export const MENSAGEM_REGULAMENTO_PENDENTE = 'As Regras de uso do Food Truck foram atualizadas. Leia e aceite a nova versão para fazer novos agendamentos.';

/**
 * Versão do regulamento do Food Truck que a pessoa ainda precisa aceitar. Null quando está em dia,
 * quando não há regulamento publicado ou quando ela ainda não tem ficha (o aceite é feito no cadastro).
 * O aceite vale para o PDF publicado até aquele momento: PDF trocado depois exige novo aceite.
 */
async function versaoPendente(c: pg.PoolClient, organizacaoId: string, usuarioId: string): Promise<string | null> {
  const r = await c.query(
    `SELECT r.atualizado_em::text AS versao
       FROM servicos.regulamentos r
       JOIN servicos.fichas_food_truck f ON f.organizacao_id = r.organizacao_id AND f.usuario_id = $2
      WHERE r.organizacao_id = $1 AND r.chave = 'food_truck'
        AND (f.regulamento_aceito_em IS NULL OR f.regulamento_aceito_em < r.atualizado_em)`,
    [organizacaoId, usuarioId],
  );
  return (r.rows[0]?.versao as string | undefined) ?? null;
}

export async function regulamentoPendente(pool: pg.Pool, organizacaoId: string, usuarioId: string): Promise<string | null> {
  return comOrganizacao(pool, organizacaoId, (c) => versaoPendente(c, organizacaoId, usuarioId));
}

/** Confere no servidor, dentro da transação, se a pessoa aceitou a versão vigente. */
export async function exigirRegulamentoAceito(c: pg.PoolClient, organizacaoId: string, usuarioId: string): Promise<void> {
  if (await versaoPendente(c, organizacaoId, usuarioId)) throw new ErroValidacao(MENSAGEM_REGULAMENTO_PENDENTE);
}

/** A pessoa aceita a versão que foi exibida a ela. Se o PDF mudou nesse meio-tempo, o aceite é recusado. */
export async function aceitarRegulamentoFoodTruck(pool: pg.Pool, ctx: Contexto, versao: string): Promise<void> {
  await comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await c.query("SELECT set_config('app.food_truck_notificacao', 'fornecedor', true)");
    await exigir(c, ctx, 'food_truck.agendar');
    const r = (await c.query(
      `SELECT atualizado_em::text AS versao, arquivo_nome, encode(sha256(arquivo), 'hex') AS sha256
         FROM servicos.regulamentos WHERE organizacao_id = $1 AND chave = 'food_truck' FOR SHARE`,
      [ctx.organizacaoId],
    )).rows[0];
    if (!r) throw new ErroValidacao('As Regras de uso ainda não foram publicadas pela Administração.');
    if (r.versao !== versao) throw new ErroValidacao('As Regras de uso foram atualizadas agora há pouco. Leia a nova versão antes de aceitar.');
    const f = await c.query(
      'UPDATE servicos.fichas_food_truck SET regulamento_aceito_em = now() WHERE organizacao_id = $1 AND usuario_id = $2',
      [ctx.organizacaoId, ctx.usuarioId],
    );
    if (f.rowCount !== 1) throw new ErroValidacao('Envie o cadastro do Food Truck antes de aceitar as Regras de uso.');
    await registrar(c, {
      organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId, acao: 'regulamento_aceito', alvoTipo: 'regulamento', alvoId: 'food_truck',
      dados: { arquivo: r.arquivo_nome, versao: r.versao, sha256: r.sha256 },
    });
  });
}

/**
 * Registra, no agendamento, que o fornecedor confirmou estar ciente das regras.
 * A ciência passou a ser pedida a cada agendamento, e não uma única vez no cadastro: quem marca a
 * data é quem assume as regras daquela visita, e o regulamento pode ter mudado desde o cadastro.
 * Grava a data do aceite na ficha, que é o que a Administração consulta e o que resolve o aviso de
 * versão nova. Sem regulamento publicado não há o que aceitar, e o agendamento segue assim mesmo.
 */
export async function registrarCienciaDoAgendamento(c: pg.PoolClient, organizacaoId: string, usuarioId: string): Promise<void> {
  await c.query(
    'UPDATE servicos.fichas_food_truck SET regulamento_aceito_em = now() WHERE organizacao_id = $1 AND usuario_id = $2',
    [organizacaoId, usuarioId],
  );
}
