/**
 * Regra do acompanhamento do pedido de mudança para a tela do morador.
 * Usa a mesma regra de 6 etapas de processo_mudanca.ts, sem criar status próprio.
 * Enquanto a administradora e a Administração não registram decisão, essas etapas ficam "aguardando".
 */
import { montarProcesso, type DecisaoSetor, type StatusEtapa as StatusProcesso } from './processo_mudanca';

export type StatusEtapa = 'concluido' | 'em_andamento' | 'aguardando' | 'pendencia';
export type SituacaoGeral = 'andamento' | 'concluido' | 'pendencia';

export interface EntradaAcompanhamento {
  emailVerificado: boolean;
  estado: 'aberta' | 'aprovada' | 'recusada';
  documentosEnviados: number;
}

export interface EtapaAcompanhamento {
  titulo: string;
  status: StatusEtapa;
}

export interface Acompanhamento {
  situacao: SituacaoGeral;
  etapas: EtapaAcompanhamento[];
}

const EXIBIDO: Record<StatusProcesso, StatusEtapa> = {
  concluida: 'concluido',
  em_andamento: 'em_andamento',
  aguardando: 'aguardando',
  pendencia: 'pendencia',
  recusada: 'pendencia',
};

export function montarAcompanhamento(e: EntradaAcompanhamento): Acompanhamento {
  const aprovada = e.estado === 'aprovada';
  const recusada = e.estado === 'recusada';
  const decisao = (d: DecisaoSetor): DecisaoSetor => (aprovada ? 'aprovada' : recusada ? 'recusada' : d);

  const processo = montarProcesso({
    emailVerificado: e.emailVerificado,
    // A verificação por contato ou presencial ainda não entra nesta leitura: usa só o e-mail confirmado.
    verificado: e.emailVerificado,
    documentosEnviados: e.documentosEnviados,
    conferenciaAdministradora: recusada ? 'pendencia' : decisao('pendente'),
    administracao: decisao('pendente'),
    obras: aprovada ? 'aprovada' : 'pendente',
    autorizacaoEmitida: aprovada,
  });

  const etapas = processo.etapas.map((p) => ({ titulo: p.titulo, status: EXIBIDO[p.status] }));
  const situacao: SituacaoGeral =
    processo.situacao === 'concluida' ? 'concluido' : processo.situacao === 'andamento' ? 'andamento' : 'pendencia';
  return { situacao, etapas };
}
