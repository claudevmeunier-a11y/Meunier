import type pg from 'pg';
import { comOrganizacao } from '../nucleo/db';
import { permissoesEfetivas, type Contexto } from '../autorizacao/permissoes';
import { ErroAutorizacao } from '../nucleo/erros';
import { somarDias } from './datas';

/**
 * Central de notificações da administração. Como no portal, as notificações são calculadas a partir dos fatos
 * (sem cópia), e a leitura fica em comunicacao.notificacoes_lidas. A chave é estável, o que evita duplicidade.
 */
export interface NotificacaoAdmin {
  chave: string;
  quando: string;
  titulo: string;
  texto: string;
  href: string;
  lida: boolean;
}

export const JANELA_DIAS = 30;
export const LIMITE = 100;

export async function notificacoesAdministracao(pool: pg.Pool, ctx: Contexto, hoje: string): Promise<NotificacaoAdmin[]> {
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    const p = await permissoesEfetivas(c, ctx);
    const lista: Omit<NotificacaoAdmin, 'lida'>[] = [];
    const desde = somarDias(hoje, -JANELA_DIAS);
    const iso = (d: Date | string) => new Date(d).toISOString();

    if (p.has('servicos.decidir')) {
      const mud = await c.query(
        `SELECT a.id, a.protocolo, a.unidade_identificador AS unidade, a.criado_em,
                to_char(((a.criado_em AT TIME ZONE 'America/Sao_Paulo')::date + pr.dias), 'YYYY-MM-DD') AS prazo
           FROM servicos.autorizacoes_mudanca a
           LEFT JOIN servicos.prazos_solicitacao pr ON pr.organizacao_id = a.organizacao_id AND pr.tipo = 'mudanca'
          WHERE a.organizacao_id = $1 AND a.estado = 'aberta'`,
        [ctx.organizacaoId],
      );
      const sai = await c.query(
        `SELECT s.id, s.protocolo, u.identificador AS unidade, s.criado_em,
                to_char(((s.criado_em AT TIME ZONE 'America/Sao_Paulo')::date + pr.dias), 'YYYY-MM-DD') AS prazo
           FROM servicos.comunicados_saida s
           JOIN cadastro.vinculos v ON v.organizacao_id = s.organizacao_id AND v.id = s.vinculo_id
           JOIN cadastro.unidades u ON u.organizacao_id = v.organizacao_id AND u.id = v.unidade_id
           LEFT JOIN servicos.prazos_solicitacao pr ON pr.organizacao_id = s.organizacao_id AND pr.tipo = 'saida'
          WHERE s.organizacao_id = $1 AND s.estado = 'aguardando_validacao'`,
        [ctx.organizacaoId],
      );
      const abertas = [
        ...mud.rows.map((l) => ({ ...l, tipo: 'mudanca', nome: 'Autorização de mudança', href: `/admin/servicos/mudanca/${l.id}` })),
        ...sai.rows.map((l) => ({ ...l, tipo: 'saida', nome: 'Comunicado de saída', href: `/admin/servicos/saida/${l.id}` })),
      ];
      for (const s of abertas) {
        const texto = `${s.nome} · ${s.protocolo} · unidade ${s.unidade}`;
        if (iso(s.criado_em).slice(0, 10) >= desde) {
          lista.push({ chave: `adm:nova:${s.tipo}:${s.id}`, quando: iso(s.criado_em), titulo: 'Nova solicitação recebida', texto, href: s.href });
        }
        if (s.prazo && s.prazo < hoje) {
          lista.push({ chave: `adm:prazo-vencido:${s.tipo}:${s.id}:${s.prazo}`, quando: `${somarDias(s.prazo, 1)}T03:00:00.000Z`, titulo: 'Prazo vencido', texto, href: s.href });
        } else if (s.prazo && s.prazo <= somarDias(hoje, 1)) {
          lista.push({ chave: `adm:prazo-proximo:${s.tipo}:${s.id}:${s.prazo}`, quando: `${hoje}T03:00:00.000Z`, titulo: s.prazo === hoje ? 'Prazo vence hoje' : 'Prazo vence amanhã', texto, href: s.href });
        }
      }
      const atrib = await c.query(
        `SELECT id, protocolo, responsavel_em, 'mudanca' AS tipo FROM servicos.autorizacoes_mudanca
          WHERE organizacao_id = $1 AND estado = 'aberta' AND responsavel_id = $2 AND responsavel_por IS DISTINCT FROM $2 AND responsavel_em >= $3::date
         UNION ALL
         SELECT id, protocolo, responsavel_em, 'saida' FROM servicos.comunicados_saida
          WHERE organizacao_id = $1 AND estado = 'aguardando_validacao' AND responsavel_id = $2 AND responsavel_por IS DISTINCT FROM $2 AND responsavel_em >= $3::date`,
        [ctx.organizacaoId, ctx.usuarioId, desde],
      );
      for (const a of atrib.rows) {
        lista.push({ chave: `adm:atribuida:${a.id}:${new Date(a.responsavel_em).getTime()}`, quando: iso(a.responsavel_em), titulo: 'Solicitação atribuída a você', texto: `${a.tipo === 'mudanca' ? 'Autorização de mudança' : 'Comunicado de saída'} · ${a.protocolo}`, href: `/admin/servicos/${a.tipo}/${a.id}` });
      }
      if (p.has('mudancas.obras')) {
        const enc = await c.query(
          `SELECT h.id, h.criado_em, a.id AS autorizacao_id, a.protocolo
             FROM servicos.historico_mudanca h
             JOIN servicos.autorizacoes_mudanca a ON a.organizacao_id = h.organizacao_id AND a.id = h.autorizacao_id
            WHERE h.organizacao_id = $1 AND a.estado = 'aberta' AND a.setor_atual = 'obras'
              AND h.acao = 'Encaminhado para Setor de Obras' AND h.usuario_id IS DISTINCT FROM $2 AND h.criado_em >= $3::date`,
          [ctx.organizacaoId, ctx.usuarioId, desde],
        );
        for (const e of enc.rows) {
          lista.push({ chave: `adm:encaminhada:${e.id}`, quando: iso(e.criado_em), titulo: 'Processo encaminhado ao Setor de Obras', texto: `Autorização de mudança · ${e.protocolo}`, href: `/admin/servicos/mudanca/${e.autorizacao_id}` });
        }
      }
      const docs = await c.query(
        `SELECT d.id, d.criado_em, a.id AS autorizacao_id, a.protocolo
           FROM servicos.documentos_mudanca d
           JOIN servicos.autorizacoes_mudanca a ON a.organizacao_id = d.organizacao_id AND a.id = d.autorizacao_id
          WHERE d.organizacao_id = $1 AND a.estado = 'aberta' AND d.criado_em >= $2::date`,
        [ctx.organizacaoId, desde],
      );
      for (const d of docs.rows) {
        lista.push({ chave: `adm:doc:${d.id}`, quando: iso(d.criado_em), titulo: 'Documento recebido', texto: `Autorização de mudança · ${d.protocolo}`, href: `/admin/servicos/mudanca/${d.autorizacao_id}` });
      }
    }

    if (p.has('agenda.ver')) {
      // Só compromissos de outras pessoas: quem criou, alterou ou cancelou não é avisado da própria ação.
      const ev = await c.query(
        `SELECT id, titulo, to_char(data, 'YYYY-MM-DD') AS data, criado_em, criado_por, atualizado_em, atualizado_por, cancelado_em, cancelado_por
           FROM servicos.eventos_associacao
          WHERE organizacao_id = $1 AND data >= $3::date AND (criado_em >= $2::date OR atualizado_em >= $2::date OR cancelado_em >= $2::date)`,
        [ctx.organizacaoId, desde, hoje],
      );
      for (const e of ev.rows) {
        const [a, m, d] = String(e.data).split('-');
        const texto = `${e.titulo} · ${d}/${m}/${a}`;
        const href = `/admin/agenda?data=${e.data}&evento=${e.id}`;
        if (e.cancelado_em) {
          if (e.cancelado_por !== ctx.usuarioId && iso(e.cancelado_em).slice(0, 10) >= desde) {
            lista.push({ chave: `adm:evento-cancelado:${e.id}`, quando: iso(e.cancelado_em), titulo: 'Compromisso cancelado', texto, href: `/admin/agenda?data=${e.data}` });
          }
          continue;
        }
        if (e.criado_por !== ctx.usuarioId && iso(e.criado_em).slice(0, 10) >= desde) {
          lista.push({ chave: `adm:evento:${e.id}`, quando: iso(e.criado_em), titulo: 'Novo compromisso na agenda', texto, href });
        }
        if (e.atualizado_em && e.atualizado_por !== ctx.usuarioId && iso(e.atualizado_em).slice(0, 10) >= desde) {
          // A chave inclui o momento da alteração: cada nova alteração gera um aviso novo.
          lista.push({ chave: `adm:evento-alterado:${e.id}:${new Date(e.atualizado_em).getTime()}`, quando: iso(e.atualizado_em), titulo: 'Compromisso alterado', texto, href });
        }
      }
    }

    const lidas = new Set((await c.query(
      'SELECT chave FROM comunicacao.notificacoes_lidas WHERE organizacao_id = $1 AND usuario_id = $2 AND chave LIKE $3',
      [ctx.organizacaoId, ctx.usuarioId, 'adm:%'],
    )).rows.map((r) => r.chave as string));
    return lista
      .sort((x, y) => y.quando.localeCompare(x.quando))
      .slice(0, LIMITE)
      .map((n) => ({ ...n, lida: lidas.has(n.chave) }));
  });
}

/** Marca como lidas apenas chaves da administração, para a própria pessoa. */
export async function marcarLidasAdministracao(pool: pg.Pool, ctx: Contexto, chaves: string[]): Promise<void> {
  const validas = [...new Set(chaves.filter((k) => /^adm:[a-z-]+:[\w:-]{1,190}$/.test(k)))].slice(0, LIMITE);
  if (!validas.length) return;
  await comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    const p = await permissoesEfetivas(c, ctx);
    if (!p.has('servicos.decidir') && !p.has('agenda.ver')) throw new ErroAutorizacao('Sem permissão: notificações da administração');
    await c.query(
      `INSERT INTO comunicacao.notificacoes_lidas (organizacao_id, usuario_id, chave)
       SELECT $1, $2, unnest($3::text[]) ON CONFLICT DO NOTHING`,
      [ctx.organizacaoId, ctx.usuarioId, validas],
    );
  });
}
