import type pg from 'pg';
import { comOrganizacao } from '../nucleo/db';
import type { Contexto } from '../autorizacao/permissoes';
import { buscarFaq } from '../site/faq';
import { listarPublicados } from '../comunicacao/servico';
import { padraoLike } from './busca';

export type ResultadoMorador = { grupo: 'Áreas do portal' | 'Perguntas frequentes' | 'Comunicados' | 'Agenda'; titulo: string; detalhe: string; href: string };

const normalizar = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

/**
 * Busca do portal do morador. Só consulta o que a conta pode ver:
 * áreas liberadas (as do menu), perguntas frequentes, comunicados publicados (portal.acessar) e agenda (agenda.ver).
 */
export async function buscarNoPortal(pool: pg.Pool, ctx: Contexto, permissoes: ReadonlySet<string>, areas: { titulo: string; href: string }[], termo: string, hoje: string): Promise<ResultadoMorador[]> {
  const t = termo.trim();
  if (t.length < 2 || t.length > 120) return [];
  const n = normalizar(t);
  const r: ResultadoMorador[] = [];
  for (const a of areas) if (normalizar(a.titulo).includes(n)) r.push({ grupo: 'Áreas do portal', titulo: a.titulo, detalhe: 'Abrir área', href: a.href });
  if (permissoes.has('portal.acessar')) {
    for (const p of buscarFaq(t)) r.push({ grupo: 'Perguntas frequentes', titulo: p.pergunta, detalhe: p.resposta[0]?.slice(0, 140) ?? '', href: `/portal/faq?q=${encodeURIComponent(t)}#${p.id}` });
    const coms = await listarPublicados(pool, ctx).catch(() => []);
    for (const c of coms) {
      if (normalizar(`${c.titulo} ${c.corpo}`).includes(n)) r.push({ grupo: 'Comunicados', titulo: c.titulo, detalhe: c.corpo.replace(/\s+/g, ' ').slice(0, 140), href: '/portal' });
      if (r.filter((x) => x.grupo === 'Comunicados').length >= 8) break;
    }
  }
  if (permissoes.has('agenda.ver')) {
    const ev = await comOrganizacao(pool, ctx.organizacaoId, (c) => c.query(
      `SELECT titulo, to_char(data, 'DD/MM/YYYY') AS d, to_char(data, 'YYYY-MM-DD') AS iso FROM servicos.eventos_associacao
        WHERE organizacao_id = $1 AND data >= $2 AND cancelado_em IS NULL AND (titulo ILIKE $3 OR coalesce(local, '') ILIKE $3)
        ORDER BY data LIMIT 8`, [ctx.organizacaoId, hoje, padraoLike(t)])).catch(() => ({ rows: [] as Record<string, string>[] }));
    for (const e of ev.rows) r.push({ grupo: 'Agenda', titulo: e.titulo as string, detalhe: e.d as string, href: `/portal/eventos?data=${e.iso}` });
  }
  return r;
}
