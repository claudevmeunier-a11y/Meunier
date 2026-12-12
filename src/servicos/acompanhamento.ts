/**
 * Regra do acompanhamento do pedido de moradia: transforma os dados reais do pedido em etapas.
 * A administradora e o Setor de Obras ainda não têm registro próprio no banco; por isso essas etapas
 * ficam "aguardando" até que a decisão exista. Nunca mostra aprovação que ainda depende de validação humana.
 */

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

const TITULOS = [
  'Cadastro e e-mail confirmado',
  'Pedido enviado no site',
  'Documentos verificados pela IA',
  'Análise da administradora',
  'Administração',
  'Setor de Obras: pré-requisitos e aprovação',
  'Autorização de mudança emitida',
];

export function montarAcompanhamento(e: EntradaAcompanhamento): Acompanhamento {
  const etapas: EtapaAcompanhamento[] = TITULOS.map((titulo) => ({ titulo, status: 'aguardando' as StatusEtapa }));

  if (!e.emailVerificado) {
    etapas[0].status = 'em_andamento';
    return { situacao: 'andamento', etapas };
  }
  etapas[0].status = 'concluido';
  etapas[1].status = 'concluido';

  if (e.estado === 'aprovada') {
    etapas.forEach((t) => (t.status = 'concluido'));
    return { situacao: 'concluido', etapas };
  }

  if (e.documentosEnviados > 0) {
    etapas[2].status = 'em_andamento';
  } else {
    etapas[2].status = 'aguardando';
  }

  if (e.estado === 'recusada') {
    etapas[3].status = 'pendencia';
    return { situacao: 'pendencia', etapas };
  }
  return { situacao: 'andamento', etapas };
}
