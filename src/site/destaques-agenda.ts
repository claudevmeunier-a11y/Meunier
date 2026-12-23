import type pg from 'pg';
import type { Contexto } from '../autorizacao/permissoes';
import { listarAgenda } from '../painel/agenda';
import { CALENDARIOS } from '../servicos/eventos_associacao';
import type { Destaque } from '@/app/portal/destaques-rotativos';

/**
 * Eventos de hoje da Agenda Oficial no formato da caixa em flash (mesma do portal do morador).
 * `detalhe` monta o link de cada evento (portal: tela de detalhes; administração: detalhe da agenda).
 */
export async function destaquesDeHoje(pool: pg.Pool, ctx: Contexto, hoje: string, detalhe: (data: string, id: string) => string): Promise<Destaque[]> {
  const itens = await listarAgenda(pool, ctx, hoje, hoje).then((a) => a.itens).catch(() => []);
  return [...itens].sort((a, b) => (a.horaInicio ?? '').localeCompare(b.horaInicio ?? '')).map((e) => ({
    tipo: 'evento' as const,
    titulo: e.nomeExibicao ?? e.titulo,
    horario: e.horaInicio ? `${e.horaInicio.slice(0, 5)}${e.horaFim ? `–${e.horaFim.slice(0, 5)}` : ''}` : null,
    categoria: CALENDARIOS[e.calendario as keyof typeof CALENDARIOS] ?? 'Associação',
    local: e.local,
    href: detalhe(e.data, e.id),
    imagem: e.imagemUrl ?? null,
  }));
}
