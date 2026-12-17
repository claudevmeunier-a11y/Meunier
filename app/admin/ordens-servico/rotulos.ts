import type { EstadoOs } from '@/src/ordens_servico/servico';

/** Selos do Design System para cada situação da ordem de serviço. */
export const CLASSE_ESTADO: Record<EstadoOs, string> = {
  aberta: 'status-inicio', em_execucao: 'status-andamento', concluida: 'status-ok', cancelada: 'status-pendencia',
};
