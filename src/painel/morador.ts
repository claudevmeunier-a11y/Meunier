import type pg from 'pg';
import type { Contexto } from '../autorizacao/permissoes';
import { ErroAutorizacao } from '../nucleo/erros';
import { minhasSolicitacoes } from '../servicos/minhas_solicitacoes';
import { meusComunicadosSaida } from '../servicos/servico';
import { meusPedidos, ROTULOS_TIPO } from '../ocorrencias/servico';
import { minhasReservas } from '../reservas/servico';
import { minhaFicha } from '../cadastro/ficha';
import { listarAgenda } from './agenda';

/**
 * Visão geral do morador: os dados da própria unidade e conta, no padrão do Painel administrativo.
 * Reaproveita os serviços do portal (cada um confere a permissão no servidor); o que a conta não pode ver fica de fora.
 */
export type SolicitacaoResumo = { tipo: string; protocolo: string; situacao: string; andamento: boolean; data: string; href: string };
export type PainelMorador = {
  solicitacoes: SolicitacaoResumo[] | null;
  reservas: { espaco: string; data: string; hora: number; estado: string }[] | null;
  ocorrenciasAbertas: number | null;
  fichaEmAnalise: number | null;
  eventos: { titulo: string; data: string; href: string }[] | null;
};

async function talvez<T>(f: () => Promise<T>): Promise<T | null> {
  try { return await f(); } catch (e) { if (e instanceof ErroAutorizacao) return null; throw e; }
}

const SITUACAO_MUDANCA: Record<string, string> = { analise: 'Em análise', pendencia: 'Com pendência', concluida: 'Concluída', recusada: 'Recusada', cancelada: 'Cancelada' };
const SITUACAO_SAIDA: Record<string, string> = { aguardando_validacao: 'Aguardando validação', validado: 'Validado', recusado: 'Recusado' };
const SITUACAO_OCORRENCIA: Record<string, string> = { recebido: 'Recebida', em_analise: 'Em análise', respondido: 'Respondida' };

export async function painelDoMorador(pool: pg.Pool, ctx: Contexto, p: { email: string | null; unidadeId: string | null; hoje: string }): Promise<PainelMorador> {
  const [mudancas, saidas, ocorrencias, reservas, ficha, eventos] = await Promise.all([
    p.email ? talvez(() => minhasSolicitacoes(pool, ctx, p.email!, null, 1)) : Promise.resolve(null),
    talvez(() => meusComunicadosSaida(pool, ctx)),
    talvez(() => meusPedidos(pool, ctx)),
    talvez(() => minhasReservas(pool, ctx)),
    p.unidadeId ? talvez(() => minhaFicha(pool, ctx, p.unidadeId!)) : Promise.resolve(null),
    // Agenda Oficial (a mesma da administração), próximos 30 dias.
    talvez(() => listarAgenda(pool, ctx, p.hoje, new Date(Date.parse(`${p.hoje}T12:00:00Z`) + 30 * 864e5).toISOString().slice(0, 10)).then((a) => a.itens)),
  ]);
  let solicitacoes: SolicitacaoResumo[] | null = null;
  if (mudancas || saidas || ocorrencias) {
    solicitacoes = [
      ...(mudancas?.itens ?? []).map((s) => ({ tipo: 'Autorização de mudança', protocolo: s.protocolo, situacao: SITUACAO_MUDANCA[s.situacao] ?? s.situacao, andamento: s.situacao === 'analise' || s.situacao === 'pendencia', data: s.criadaEm.slice(0, 10), href: '/portal/solicitacoes' })),
      ...((saidas ?? []) as { protocolo: string; data_saida: string; estado: string }[]).map((s) => ({ tipo: 'Comunicado de saída', protocolo: s.protocolo, situacao: SITUACAO_SAIDA[s.estado] ?? s.estado, andamento: s.estado === 'aguardando_validacao', data: s.data_saida, href: '/portal/saida' })),
      ...(ocorrencias ?? []).map((o) => ({ tipo: ROTULOS_TIPO[o.tipo] ?? 'Ocorrência', protocolo: o.protocolo, situacao: SITUACAO_OCORRENCIA[o.estado] ?? o.estado, andamento: o.estado !== 'respondido', data: '', href: '/portal/servicos' })),
    ].sort((a, b) => Number(b.andamento) - Number(a.andamento));
  }
  return {
    solicitacoes,
    reservas,
    ocorrenciasAbertas: ocorrencias ? ocorrencias.filter((o) => o.estado !== 'respondido').length : null,
    fichaEmAnalise: ficha ? ficha.filter((i) => i.estado === 'pendente' || i.saidaSolicitadaEm).length : null,
    eventos: eventos ? [...eventos].sort((a, b) => `${a.data} ${a.horaInicio ?? ''}`.localeCompare(`${b.data} ${b.horaInicio ?? ''}`)).slice(0, 5).map((e) => ({ titulo: e.nomeExibicao ?? e.titulo, data: e.data, href: `/portal/agenda/evento?data=${e.data}&id=${encodeURIComponent(e.id)}` })) : null,
  };
}
