import type pg from 'pg';
import { comOrganizacao } from '../nucleo/db';
import { exigir, type Contexto } from '../autorizacao/permissoes';
import { ErroValidacao } from '../nucleo/erros';
import { registrar } from '../auditoria/registro';
import { montarAcompanhamento, type Acompanhamento } from '../servicos/acompanhamento';

/**
 * Detalhe administrativo da autorização de mudança. Lê a mesma fonte do Portal do Morador:
 * as etapas vêm de montarAcompanhamento, sem status próprio.
 */

export interface Movimentacao {
  em: string;
  acao: string;
  responsavel: string | null;
  observacaoPublica: string | null;
  observacaoInterna: string | null;
}

export interface Pendencia {
  id: string;
  descricao: string;
  criadaEm: string;
  resolvidaEm: string | null;
}

export interface DetalheMudanca {
  id: string;
  protocolo: string;
  estado: 'aberta' | 'aprovada' | 'recusada';
  solicitante: { nome: string; email: string; telefone: string | null; cpfFinal: string | null };
  unidade: string;
  dataPrevista: string;
  abertaEm: string;
  prazo: string | null;
  motivoRecusa: string | null;
  documentos: { tipo: string; nome: string; tamanho: number; enviadoEm: string }[];
  pendencias: Pendencia[];
  historico: Movimentacao[];
  acompanhamento: Acompanhamento;
  etapaAtual: number;
  responsavel: { id: string; nome: string; desde: string } | null;
  origem: { tipo: 'portal' | 'administracao'; abertoPor: string | null };
}

const TIPO_DOCUMENTO: Record<string, string> = {
  documento_identidade: 'Documento de identidade',
  comprovante_endereco: 'Comprovante de endereço',
  contrato: 'Contrato',
  contrato_aluguel: 'Contrato de aluguel',
  contrato_compra_venda: 'Contrato de compra e venda',
  ficha_cadastral: 'Ficha cadastral',
  outro: 'Outro documento',
};

export function rotuloDocumento(tipo: string): string {
  return TIPO_DOCUMENTO[tipo] ?? 'Documento';
}

export async function detalheMudanca(pool: pg.Pool, ctx: Contexto, id: string): Promise<DetalheMudanca | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'servicos.decidir');
    const r = await c.query(
      `SELECT a.*, a.data_prevista::text AS data_prevista_txt, ud.nome AS decidido_por_nome, uc.nome AS contato_por_nome, coalesce(nullif(ur.nome, ''), ur.email) AS responsavel_nome, coalesce(nullif(ua.nome, ''), ua.email) AS aberto_por_nome,
              to_char(((a.criado_em AT TIME ZONE 'America/Sao_Paulo')::date + p.dias), 'YYYY-MM-DD') AS prazo
         FROM servicos.autorizacoes_mudanca a
         LEFT JOIN servicos.prazos_solicitacao p ON p.organizacao_id = a.organizacao_id AND p.tipo = 'mudanca'
         LEFT JOIN identidade.usuarios ud ON ud.id = a.decidido_por
         LEFT JOIN identidade.usuarios uc ON uc.id = a.contato_confirmado_por
         LEFT JOIN identidade.usuarios ur ON ur.id = a.responsavel_id
         LEFT JOIN identidade.usuarios ua ON ua.id = a.aberto_por
        WHERE a.organizacao_id = $1 AND a.id = $2`,
      [ctx.organizacaoId, id],
    );
    const a = r.rows[0];
    if (!a) return null;
    const docs = await c.query(
      `SELECT tipo, nome, tamanho, criado_em FROM servicos.documentos_mudanca WHERE organizacao_id = $1 AND autorizacao_id = $2 ORDER BY criado_em`,
      [ctx.organizacaoId, id],
    );
    const pend = await c.query(
      `SELECT id, descricao, criada_em, resolvida_em FROM servicos.pendencias_mudanca WHERE organizacao_id = $1 AND autorizacao_id = $2 ORDER BY criada_em`,
      [ctx.organizacaoId, id],
    );
    const hist = await c.query(
      `SELECT h.criado_em, h.acao, h.observacao_publica, h.observacao_interna, u.nome
         FROM servicos.historico_mudanca h LEFT JOIN identidade.usuarios u ON u.id = h.usuario_id
        WHERE h.organizacao_id = $1 AND h.autorizacao_id = $2`,
      [ctx.organizacaoId, id],
    );
    const iso = (d: Date | string) => new Date(d).toISOString();
    const mov = (em: Date | string, acao: string, responsavel: string | null = null): Movimentacao =>
      ({ em: iso(em), acao, responsavel, observacaoPublica: null, observacaoInterna: null });
    // Movimentações derivadas dos fatos já registrados, somadas ao histórico do processo.
    const historico: Movimentacao[] = [
      a.origem === 'administracao' ? mov(a.criado_em, 'Pedido registrado pela administração em nome do solicitante', a.aberto_por_nome) : mov(a.criado_em, 'Pedido aberto pelo solicitante'),
      ...(a.email_verificado_em ? [mov(a.email_verificado_em, 'E-mail confirmado pelo solicitante')] : []),
      ...(a.contato_confirmado_em ? [mov(a.contato_confirmado_em, 'Contato confirmado pela administração', a.contato_por_nome)] : []),
      ...docs.rows.map((d) => mov(d.criado_em, `Documento enviado: ${rotuloDocumento(d.tipo)}`)),
      ...pend.rows.filter((p) => p.resolvida_em).map((p) => mov(p.resolvida_em, 'Complementação marcada como resolvida')),
      ...hist.rows.map((h) => ({ em: iso(h.criado_em), acao: h.acao, responsavel: h.nome ?? null, observacaoPublica: h.observacao_publica, observacaoInterna: h.observacao_interna })),
      ...(a.decidido_em ? [mov(a.decidido_em, a.estado === 'aprovada' ? 'Autorização aprovada' : 'Pedido recusado', a.decidido_por_nome)] : []),
    ].sort((x, y) => x.em.localeCompare(y.em));

    const acompanhamento = montarAcompanhamento({ emailVerificado: Boolean(a.email_verificado_em), estado: a.estado, documentosEnviados: docs.rowCount ?? 0 });
    const etapaAtual = (acompanhamento.etapas.findIndex((e) => e.status !== 'concluido') + 1) || 6;
    return {
      id: a.id,
      protocolo: a.protocolo,
      estado: a.estado,
      solicitante: { nome: a.nome, email: a.email, telefone: a.telefone ?? null, cpfFinal: a.cpf_final ?? null },
      unidade: a.unidade_identificador,
      dataPrevista: a.data_prevista_txt,
      abertaEm: iso(a.criado_em),
      prazo: a.prazo ?? null,
      motivoRecusa: a.motivo ?? null,
      documentos: docs.rows.map((d) => ({ tipo: d.tipo, nome: d.nome, tamanho: d.tamanho, enviadoEm: iso(d.criado_em) })),
      pendencias: pend.rows.map((p) => ({ id: p.id, descricao: p.descricao, criadaEm: iso(p.criada_em), resolvidaEm: p.resolvida_em ? iso(p.resolvida_em) : null })),
      historico,
      acompanhamento,
      etapaAtual,
      origem: { tipo: a.origem, abertoPor: a.aberto_por_nome ?? null },
      responsavel: a.responsavel_id ? { id: a.responsavel_id, nome: a.responsavel_nome, desde: iso(a.responsavel_em) } : null,
    };
  });
}

/** Etapa (1 a 6) em que o processo está, para registrar no histórico. */
async function etapaDoPedido(c: pg.PoolClient, organizacaoId: string, id: string): Promise<number> {
  const r = await c.query(
    `SELECT a.estado, a.email_verificado_em IS NOT NULL AS email,
            (SELECT count(*)::int FROM servicos.documentos_mudanca d WHERE d.organizacao_id = a.organizacao_id AND d.autorizacao_id = a.id) AS docs
       FROM servicos.autorizacoes_mudanca a WHERE a.organizacao_id = $1 AND a.id = $2 FOR UPDATE`,
    [organizacaoId, id],
  );
  const l = r.rows[0];
  if (!l) throw new ErroValidacao('Pedido não encontrado.');
  if (l.estado !== 'aberta') throw new ErroValidacao('O pedido já foi decidido e não aceita novas movimentações.');
  const ac = montarAcompanhamento({ emailVerificado: l.email, estado: 'aberta', documentosEnviados: l.docs });
  return (ac.etapas.findIndex((e) => e.status !== 'concluido') + 1) || 6;
}

/** Registra observação interna e/ou para o solicitante. Somente inclusão, com auditoria na mesma transação. */
export async function registrarObservacao(pool: pg.Pool, ctx: Contexto, id: string, obs: { interna?: string; publica?: string }): Promise<void> {
  const interna = obs.interna?.trim() || null;
  const publica = obs.publica?.trim() || null;
  if (!interna && !publica) throw new ErroValidacao('Escreva a observação.');
  if ((interna?.length ?? 0) > 1000 || (publica?.length ?? 0) > 1000) throw new ErroValidacao('A observação pode ter até 1.000 caracteres.');
  await comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'servicos.decidir');
    const etapa = await etapaDoPedido(c, ctx.organizacaoId, id);
    await c.query(
      `INSERT INTO servicos.historico_mudanca (organizacao_id, autorizacao_id, etapa, setor, acao, observacao_publica, observacao_interna, usuario_id)
       VALUES ($1, $2, $3, 'administracao', 'Observação registrada', $4, $5, $6)`,
      [ctx.organizacaoId, id, etapa, publica, interna, ctx.usuarioId],
    );
    await registrar(c, { organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId, acao: 'autorizacao_mudanca_observacao', alvoTipo: 'autorizacao_mudanca', alvoId: id, dados: { interna: Boolean(interna), publica: Boolean(publica) } });
  });
}

/** Pede complementação ao solicitante: abre uma pendência e registra no histórico. */
export async function solicitarComplementacao(pool: pg.Pool, ctx: Contexto, id: string, descricao: string): Promise<void> {
  const texto = descricao.trim();
  if (texto.length < 5 || texto.length > 1000) throw new ErroValidacao('Descreva a complementação (5 a 1.000 caracteres).');
  await comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'servicos.decidir');
    const etapa = await etapaDoPedido(c, ctx.organizacaoId, id);
    const dup = await c.query(
      `SELECT 1 FROM servicos.pendencias_mudanca WHERE organizacao_id = $1 AND autorizacao_id = $2 AND resolvida_em IS NULL AND descricao = $3`,
      [ctx.organizacaoId, id, texto],
    );
    if (dup.rowCount) throw new ErroValidacao('Esta complementação já foi solicitada e está em aberto.');
    await c.query(
      `INSERT INTO servicos.pendencias_mudanca (organizacao_id, autorizacao_id, setor, descricao, criada_por) VALUES ($1, $2, 'administracao', $3, $4)`,
      [ctx.organizacaoId, id, texto, ctx.usuarioId],
    );
    await c.query(
      `INSERT INTO servicos.historico_mudanca (organizacao_id, autorizacao_id, etapa, setor, acao, observacao_publica, usuario_id)
       VALUES ($1, $2, $3, 'administracao', 'Complementação solicitada', $4, $5)`,
      [ctx.organizacaoId, id, etapa, texto, ctx.usuarioId],
    );
    await registrar(c, { organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId, acao: 'autorizacao_mudanca_complementacao', alvoTipo: 'autorizacao_mudanca', alvoId: id });
  });
}

/** Marca uma complementação como resolvida (por exemplo, documento recebido). */
export async function resolverPendencia(pool: pg.Pool, ctx: Contexto, autorizacaoId: string, pendenciaId: string): Promise<void> {
  await comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'servicos.decidir');
    await etapaDoPedido(c, ctx.organizacaoId, autorizacaoId);
    const r = await c.query(
      `UPDATE servicos.pendencias_mudanca SET resolvida_em = now()
        WHERE organizacao_id = $1 AND autorizacao_id = $2 AND id = $3 AND resolvida_em IS NULL`,
      [ctx.organizacaoId, autorizacaoId, pendenciaId],
    );
    if (!r.rowCount) throw new ErroValidacao('Complementação não encontrada ou já resolvida.');
    await registrar(c, { organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId, acao: 'autorizacao_mudanca_pendencia_resolvida', alvoTipo: 'autorizacao_mudanca', alvoId: autorizacaoId });
  });
}


export interface Colaborador { id: string; nome: string }

/** Pessoas ativas da organização que podem atender solicitações (servicos.decidir). */
export async function colaboradoresNo(c: pg.PoolClient, organizacaoId: string): Promise<Colaborador[]> {
  const r = await c.query(
    `SELECT DISTINCT u.id, coalesce(nullif(u.nome, ''), u.email) AS nome
       FROM identidade.participacoes pa
       JOIN identidade.usuarios u ON u.id = pa.usuario_id
       JOIN identidade.participacao_papeis pr ON pr.organizacao_id = pa.organizacao_id AND pr.participacao_id = pa.id
       JOIN identidade.papel_permissoes pp ON pp.organizacao_id = pr.organizacao_id AND pp.papel_id = pr.papel_id
      WHERE pa.organizacao_id = $1 AND pa.ativo AND pp.permissao = 'servicos.decidir'
      ORDER BY 2`,
    [organizacaoId],
  );
  return r.rows.map((l) => ({ id: l.id, nome: l.nome }));
}

export async function colaboradoresAtendimento(pool: pg.Pool, ctx: Contexto): Promise<Colaborador[]> {
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'servicos.decidir');
    return colaboradoresNo(c, ctx.organizacaoId);
  });
}

/**
 * Define o responsável pelo atendimento.
 * Assumir (para si) só vale se o pedido estiver sem responsável, para não tomar o atendimento de um colega sem querer.
 * Atribuir (escolhendo a pessoa) troca o responsável e fica registrado no histórico e na auditoria.
 */
export async function definirResponsavel(
  pool: pg.Pool, ctx: Contexto, id: string, modo: 'assumir' | 'atribuir', usuarioId?: string,
): Promise<void> {
  const alvo = modo === 'assumir' ? ctx.usuarioId : usuarioId;
  if (!alvo || !/^[0-9a-f-]{36}$/i.test(alvo)) throw new ErroValidacao('Escolha o responsável.');
  await comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'servicos.decidir');
    const etapa = await etapaDoPedido(c, ctx.organizacaoId, id); // trava a linha e confere se está aberta
    const atual = (await c.query(`SELECT responsavel_id FROM servicos.autorizacoes_mudanca WHERE organizacao_id = $1 AND id = $2`, [ctx.organizacaoId, id])).rows[0].responsavel_id as string | null;
    if (atual === alvo) throw new ErroValidacao(modo === 'assumir' ? 'Você já é o responsável por este atendimento.' : 'Esta pessoa já é a responsável.');
    if (modo === 'assumir' && atual) throw new ErroValidacao('Este atendimento já tem responsável. Use "Atribuir" para trocar.');
    const pessoa = (await colaboradoresNo(c, ctx.organizacaoId)).find((p) => p.id === alvo);
    if (!pessoa) throw new ErroValidacao('A pessoa escolhida não pode atender solicitações.');
    await c.query(
      `UPDATE servicos.autorizacoes_mudanca SET responsavel_id = $3, responsavel_em = now(), responsavel_por = $4 WHERE organizacao_id = $1 AND id = $2`,
      [ctx.organizacaoId, id, alvo, ctx.usuarioId],
    );
    await c.query(
      `INSERT INTO servicos.historico_mudanca (organizacao_id, autorizacao_id, etapa, setor, acao, usuario_id)
       VALUES ($1, $2, $3, 'administracao', $4, $5)`,
      [ctx.organizacaoId, id, etapa, modo === 'assumir' ? 'Atendimento assumido' : `Atendimento atribuído a ${pessoa.nome}`, ctx.usuarioId],
    );
    await registrar(c, { organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId, acao: `autorizacao_mudanca_${modo === 'assumir' ? 'assumida' : 'atribuida'}`, alvoTipo: 'autorizacao_mudanca', alvoId: id, dados: { anterior: atual, novo: alvo } });
  });
}
