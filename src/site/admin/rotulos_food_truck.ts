import type { SituacaoOperacional } from '../../servicos/food_truck_fornecedores';

export const CATEGORIA_FT: Record<string, string> = { salgado: 'Salgado', doce: 'Doce', livre: 'Livre' };
export const SITUACAO_VISITA_FT: Record<string, string> = {
  agendada: 'Agendada', confirmada: 'Confirmada', cancelada: 'Cancelada', liberada: 'Vaga liberada', falta: 'Falta registrada',
};
export const OPERACIONAL_FT: Record<SituacaoOperacional, { rotulo: string; classe: string }> = {
  liberado: { rotulo: 'Liberado', classe: 'status-ok' },
  falta_pendente: { rotulo: 'Com falta pendente', classe: 'status-andamento' },
  bloqueado: { rotulo: 'Bloqueado', classe: 'status-pendencia' },
};
export const dataBrFt = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString('pt-BR', { timeZone: 'UTC' });
export const dataHoraBrFt = (iso: string) => new Date(iso).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'short' });
/** WhatsApp em formato de leitura: (11) 99999-0000. */
export function telefoneFt(n: string): string {
  const m = /^(?:55)?(\d{2})(\d{4,5})(\d{4})$/.exec(n);
  return m ? `(${m[1]}) ${m[2]}-${m[3]}` : n;
}
