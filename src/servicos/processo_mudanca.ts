/**
 * Fonte única do andamento da autorização de mudança. Não guarda status próprio:
 * as etapas são derivadas dos fatos registrados (e-mail, verificação, decisões, pendências e emissão).
 */

export type StatusEtapa = 'concluida' | 'em_andamento' | 'aguardando' | 'pendencia' | 'recusada';
export type DecisaoSetor = 'pendente' | 'aprovada' | 'recusada' | 'pendencia';

export interface FatosProcesso {
  emailVerificado: boolean;
  verificado: boolean;
  documentosEnviados: number;
  conferenciaAdministradora: DecisaoSetor;
  administracao: DecisaoSetor;
  /** 'dispensada' quando a regra existente não exige a análise do Setor de Obras. */
  obras: DecisaoSetor | 'dispensada';
  autorizacaoEmitida: boolean;
}

export interface EtapaProcesso {
  numero: 1 | 2 | 3 | 4 | 5 | 6;
  titulo: string;
  status: StatusEtapa;
}

export interface ProcessoMudanca {
  etapas: EtapaProcesso[];
  etapaAtual: number;
  situacao: 'andamento' | 'pendencia' | 'recusada' | 'concluida';
  podeEmitir: boolean;
}

export const TITULOS_ETAPAS = [
  'Cadastro e e-mail confirmados',
  'Pedido enviado',
  'Conferência pela administradora',
  'Administração do Golden',
  'Setor de Obras',
  'Autorização de mudança emitida',
] as const;

const aprovado = (d: DecisaoSetor | 'dispensada') => d === 'aprovada' || d === 'dispensada';

export function montarProcesso(f: FatosProcesso): ProcessoMudanca {
  const e1 = f.emailVerificado && f.verificado;
  const e2 = e1 && f.documentosEnviados > 0;
  const e3 = e2 && f.conferenciaAdministradora === 'aprovada';
  const e4 = e3 && f.administracao === 'aprovada';
  const e5 = e4 && aprovado(f.obras);
  // Emissão só depois de todas as aprovações obrigatórias.
  const podeEmitir = e5;

  const st = (concluida: boolean, anterior: boolean, pendencia: boolean, recusada = false): StatusEtapa => {
    if (recusada) return 'recusada';
    if (pendencia) return 'pendencia';
    if (concluida) return 'concluida';
    return anterior ? 'em_andamento' : 'aguardando';
  };

  const etapas: EtapaProcesso[] = [
    { numero: 1, titulo: TITULOS_ETAPAS[0], status: st(e1, true, false) },
    { numero: 2, titulo: TITULOS_ETAPAS[1], status: st(e2, e1, false) },
    { numero: 3, titulo: TITULOS_ETAPAS[2], status: st(e3, e2, f.conferenciaAdministradora === 'pendencia') },
    { numero: 4, titulo: TITULOS_ETAPAS[3], status: st(e4, e3, f.administracao === 'pendencia', f.administracao === 'recusada') },
    { numero: 5, titulo: TITULOS_ETAPAS[4], status: st(e5, e4, f.obras === 'pendencia', f.obras === 'recusada') },
    { numero: 6, titulo: TITULOS_ETAPAS[5], status: st(f.autorizacaoEmitida && podeEmitir, podeEmitir, false) },
  ];

  const etapaAtual = etapas.find((e) => e.status !== 'concluida')?.numero ?? 6;
  let situacao: ProcessoMudanca['situacao'] = 'andamento';
  if (etapas.some((e) => e.status === 'recusada')) situacao = 'recusada';
  else if (etapas.some((e) => e.status === 'pendencia')) situacao = 'pendencia';
  else if (etapas.every((e) => e.status === 'concluida')) situacao = 'concluida';

  return { etapas, etapaAtual, situacao, podeEmitir };
}
