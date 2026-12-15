import type pg from 'pg';
import { comOrganizacao } from '../nucleo/db';
import { exigir, type Contexto } from '../autorizacao/permissoes';
import { ErroValidacao } from '../nucleo/erros';
import { registrar } from '../auditoria/registro';
import { colaboradoresNo, type Movimentacao } from './processo';
import { hojeSaoPaulo } from './datas';
import { novoProtocolo } from '../servicos/servico';

/** Atendimento administrativo do comunicado de saída. A decisão continua em decidirComunicadoSaida (regras inalteradas). */

const TIPO_VINCULO: Record<string, string> = { proprietario: 'Proprietário', morador: 'Morador', locatario: 'Inquilino' };

export interface DetalheSaida {
  id: string;
  protocolo: string;
  estado: 'aguardando_validacao' | 'validado' | 'recusado';
  pessoa: { nome: string; email: string };
  vinculo: string;
  unidade: string;
  unidadeId: string;
  dataSaida: string;
  abertaEm: string;
  prazo: string | null;
  motivoRecusa: string | null;
  origem: { tipo: 'portal' | 'administracao'; abertoPor: string | null };
  responsavel: { id: string; nome: string; desde: string } | null;
  historico: Movimentacao[];
}

const UUID = /^[0-9a-f-]{36}$/i;

export async function detalheSaida(pool: pg.Pool, ctx: Contexto, id: string): Promise<DetalheSaida | null> {
  if (!UUID.test(id)) return null;
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'servicos.decidir');
    const r = await c.query(
      `SELECT s.*, s.data_saida::text AS data_saida_txt, v.tipo AS vinculo_tipo, un.identificador, un.id AS unidade_id,
              coalesce(nullif(up.nome, ''), up.email) AS pessoa_nome, up.email AS pessoa_email,
              coalesce(nullif(ud.nome, ''), ud.email) AS decidido_nome, coalesce(nullif(ur.nome, ''), ur.email) AS responsavel_nome,
              coalesce(nullif(ua.nome, ''), ua.email) AS aberto_nome,
              to_char(((s.criado_em AT TIME ZONE 'America/Sao_Paulo')::date + pr.dias), 'YYYY-MM-DD') AS prazo
         FROM servicos.comunicados_saida s
         JOIN cadastro.vinculos v ON v.organizacao_id = s.organizacao_id AND v.id = s.vinculo_id
         JOIN cadastro.unidades un ON un.organizacao_id = v.organizacao_id AND un.id = v.unidade_id
         JOIN identidade.usuarios up ON up.id = s.usuario_id
         LEFT JOIN identidade.usuarios ud ON ud.id = s.decidido_por
         LEFT JOIN identidade.usuarios ur ON ur.id = s.responsavel_id
         LEFT JOIN identidade.usuarios ua ON ua.id = s.aberto_por
         LEFT JOIN servicos.prazos_solicitacao pr ON pr.organizacao_id = s.organizacao_id AND pr.tipo = 'saida'
        WHERE s.organizacao_id = $1 AND s.id = $2`,
      [ctx.organizacaoId, id],
    );
    const s = r.rows[0];
    if (!s) return null;
    const hist = await c.query(
      `SELECT h.criado_em, h.acao, h.observacao_publica, h.observacao_interna, coalesce(nullif(u.nome, ''), u.email) AS nome
         FROM servicos.historico_saida h LEFT JOIN identidade.usuarios u ON u.id = h.usuario_id
        WHERE h.organizacao_id = $1 AND h.comunicado_id = $2`,
      [ctx.organizacaoId, id],
    );
    const iso = (d: Date | string) => new Date(d).toISOString();
    const mov = (em: Date | string, acao: string, responsavel: string | null = null): Movimentacao =>
      ({ em: iso(em), acao, responsavel, observacaoPublica: null, observacaoInterna: null });
    const historico: Movimentacao[] = [
      s.origem === 'administracao' ? mov(s.criado_em, 'Comunicado registrado pela administração em nome do morador', s.aberto_nome) : mov(s.criado_em, 'Comunicado enviado pelo morador'),
      ...hist.rows.map((h) => ({ em: iso(h.criado_em), acao: h.acao, responsavel: h.nome ?? null, observacaoPublica: h.observacao_publica, observacaoInterna: h.observacao_interna })),
      ...(s.decidido_em ? [{ ...mov(s.decidido_em, s.estado === 'validado' ? 'Saída validada' : 'Comunicado recusado', s.decidido_nome), observacaoPublica: s.motivo_recusa ?? null }] : []),
    ].sort((x, y) => x.em.localeCompare(y.em));
    return {
      id: s.id, protocolo: s.protocolo, estado: s.estado,
      pessoa: { nome: s.pessoa_nome, email: s.pessoa_email },
      vinculo: TIPO_VINCULO[s.vinculo_tipo] ?? s.vinculo_tipo,
      unidade: s.identificador, unidadeId: s.unidade_id, dataSaida: s.data_saida_txt, abertaEm: iso(s.criado_em),
      prazo: s.prazo ?? null, motivoRecusa: s.motivo_recusa ?? null,
      origem: { tipo: s.origem, abertoPor: s.aberto_nome ?? null },
      responsavel: s.responsavel_id ? { id: s.responsavel_id, nome: s.responsavel_nome, desde: iso(s.responsavel_em) } : null,
      historico,
    };
  });
}

/** Trava o comunicado e confere se ainda aguarda validação. */
async function saidaAberta(c: pg.PoolClient, organizacaoId: string, id: string): Promise<{ responsavel_id: string | null }> {
  if (!UUID.test(id)) throw new ErroValidacao('Comunicado não encontrado.');
  const r = await c.query(
    `SELECT estado, responsavel_id FROM servicos.comunicados_saida WHERE organizacao_id = $1 AND id = $2 FOR UPDATE`,
    [organizacaoId, id],
  );
  if (!r.rows[0]) throw new ErroValidacao('Comunicado não encontrado.');
  if (r.rows[0].estado !== 'aguardando_validacao') throw new ErroValidacao('O comunicado já foi decidido e não aceita novas movimentações.');
  return r.rows[0];
}

export async function definirResponsavelSaida(pool: pg.Pool, ctx: Contexto, id: string, modo: 'assumir' | 'atribuir', usuarioId?: string): Promise<void> {
  const alvo = modo === 'assumir' ? ctx.usuarioId : usuarioId;
  if (!alvo || !UUID.test(alvo)) throw new ErroValidacao('Escolha o responsável.');
  await comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'servicos.decidir');
    const { responsavel_id: atual } = await saidaAberta(c, ctx.organizacaoId, id);
    if (atual === alvo) throw new ErroValidacao(modo === 'assumir' ? 'Você já é o responsável por este atendimento.' : 'Esta pessoa já é a responsável.');
    if (modo === 'assumir' && atual) throw new ErroValidacao('Este atendimento já tem responsável. Use "Atribuir" para trocar.');
    const pessoa = (await colaboradoresNo(c, ctx.organizacaoId)).find((p) => p.id === alvo);
    if (!pessoa) throw new ErroValidacao('A pessoa escolhida não pode atender solicitações.');
    await c.query(
      `UPDATE servicos.comunicados_saida SET responsavel_id = $3, responsavel_em = now(), responsavel_por = $4 WHERE organizacao_id = $1 AND id = $2`,
      [ctx.organizacaoId, id, alvo, ctx.usuarioId],
    );
    await c.query(
      `INSERT INTO servicos.historico_saida (organizacao_id, comunicado_id, acao, usuario_id) VALUES ($1, $2, $3, $4)`,
      [ctx.organizacaoId, id, modo === 'assumir' ? 'Atendimento assumido' : `Atendimento atribuído a ${pessoa.nome}`, ctx.usuarioId],
    );
    await registrar(c, { organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId, acao: `comunicado_saida_${modo === 'assumir' ? 'assumido' : 'atribuido'}`, alvoTipo: 'comunicado_saida', alvoId: id, dados: { anterior: atual, novo: alvo } });
  });
}

export async function registrarObservacaoSaida(pool: pg.Pool, ctx: Contexto, id: string, obs: { interna?: string; publica?: string }): Promise<void> {
  const interna = obs.interna?.trim() || null;
  const publica = obs.publica?.trim() || null;
  if (!interna && !publica) throw new ErroValidacao('Escreva a observação.');
  if ((interna?.length ?? 0) > 1000 || (publica?.length ?? 0) > 1000) throw new ErroValidacao('A observação pode ter até 1.000 caracteres.');
  await comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'servicos.decidir');
    await saidaAberta(c, ctx.organizacaoId, id);
    await c.query(
      `INSERT INTO servicos.historico_saida (organizacao_id, comunicado_id, acao, observacao_publica, observacao_interna, usuario_id)
       VALUES ($1, $2, 'Observação registrada', $3, $4, $5)`,
      [ctx.organizacaoId, id, publica, interna, ctx.usuarioId],
    );
    await registrar(c, { organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId, acao: 'comunicado_saida_observacao', alvoTipo: 'comunicado_saida', alvoId: id, dados: { interna: Boolean(interna), publica: Boolean(publica) } });
  });
}

export interface VinculoAtivo { id: string; nome: string; tipo: string; unidade: string }

/** Pessoas com vínculo ativo na unidade, para a administração registrar a saída em nome delas. */
export async function vinculosAtivosDaUnidade(pool: pg.Pool, ctx: Contexto, identificador: string): Promise<VinculoAtivo[]> {
  const ident = identificador.trim();
  if (!ident || ident.length > 40) return [];
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'servicos.decidir');
    const r = await c.query(
      `SELECT v.id, coalesce(nullif(u.nome, ''), u.email) AS nome, v.tipo, un.identificador
         FROM cadastro.vinculos v
         JOIN cadastro.unidades un ON un.organizacao_id = v.organizacao_id AND un.id = v.unidade_id
         JOIN identidade.usuarios u ON u.id = v.usuario_id
        WHERE v.organizacao_id = $1 AND v.fim IS NULL AND upper(un.identificador) = upper($2)
        ORDER BY v.tipo, 2`,
      [ctx.organizacaoId, ident],
    );
    return r.rows.map((l) => ({ id: l.id, nome: l.nome, tipo: TIPO_VINCULO[l.tipo] ?? l.tipo, unidade: l.identificador }));
  });
}

/** Registra o comunicado de saída em nome da pessoa do vínculo (ex.: atendimento no balcão). Validação continua com outra decisão. */
export async function registrarSaidaPelaAdministracao(pool: pg.Pool, ctx: Contexto, d: { vinculoId: string; dataSaida: string }): Promise<{ id: string; protocolo: string }> {
  if (!UUID.test(d.vinculoId)) throw new ErroValidacao('Escolha a pessoa.');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d.dataSaida)) throw new ErroValidacao('Data de saída inválida.');
  if (d.dataSaida < hojeSaoPaulo()) throw new ErroValidacao('A data de saída não pode ser no passado.');
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'servicos.decidir');
    const v = (await c.query(
      `SELECT usuario_id FROM cadastro.vinculos WHERE organizacao_id = $1 AND id = $2 AND fim IS NULL`,
      [ctx.organizacaoId, d.vinculoId],
    )).rows[0];
    if (!v) throw new ErroValidacao('Vínculo não encontrado ou já encerrado.');
    const dup = await c.query(
      `SELECT 1 FROM servicos.comunicados_saida WHERE organizacao_id = $1 AND vinculo_id = $2 AND estado = 'aguardando_validacao'`,
      [ctx.organizacaoId, d.vinculoId],
    );
    if (dup.rowCount) throw new ErroValidacao('Já existe um comunicado de saída aguardando validação para esta pessoa e unidade.');
    const protocolo = novoProtocolo('SAI');
    const id = (await c.query(
      `INSERT INTO servicos.comunicados_saida (organizacao_id, protocolo, usuario_id, vinculo_id, data_saida, estado, origem, aberto_por)
       VALUES ($1, $2, $3, $4, $5, 'aguardando_validacao', 'administracao', $6) RETURNING id`,
      [ctx.organizacaoId, protocolo, v.usuario_id, d.vinculoId, d.dataSaida, ctx.usuarioId],
    )).rows[0].id as string;
    await registrar(c, { organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId, acao: 'comunicado_saida_registrado', alvoTipo: 'comunicado_saida', alvoId: id, dados: { origem: 'administracao' } });
    return { id, protocolo };
  });
}
