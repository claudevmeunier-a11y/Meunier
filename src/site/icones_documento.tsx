import type { ReactNode } from 'react';

/** Ícones lineares das operações de documento (visualizador e listas). */
const I = (d: ReactNode, t = 20) => (
  <svg viewBox="0 0 24 24" width={t} height={t} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{d}</svg>
);
export const ICONES_DOC = {
  olho: I(<><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></>),
  baixar: I(<><path d="M12 3v12" /><path d="m7 10 5 5 5-5" /><path d="M5 21h14" /></>),
  imprimir: I(<><path d="M6 9V3h12v6" /><rect x="3" y="9" width="18" height="8" rx="2" /><path d="M6 14h12v7H6z" /></>),
  fechar: I(<path d="M6 6l12 12M18 6 6 18" />),
  voltar: I(<path d="m15 18-6-6 6-6" />),
  anterior: I(<path d="m15 18-6-6 6-6" />),
  proxima: I(<path d="m9 18 6-6-6-6" />),
  menos: I(<path d="M5 12h14" />),
  mais: I(<path d="M12 5v14M5 12h14" />),
  largura: I(<><path d="M3 12h18" /><path d="m7 8-4 4 4 4M17 8l4 4-4 4" /></>),
  telaCheia: I(<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />),
  buscar: I(<><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></>),
  miniaturas: I(<><rect x="3" y="3" width="7" height="9" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><path d="M14 4h7M14 9h7M14 15h7M14 20h7" /></>),
  historico: I(<><path d="M3 12a9 9 0 1 0 3-6.7L3 8" /><path d="M3 3v5h5" /><path d="M12 7v5l3 2" /></>),
  arquivar: I(<><rect x="3" y="4" width="18" height="5" rx="1" /><path d="M5 9v10h14V9M10 13h4" /></>),
  excluir: I(<><path d="M4 7h16M10 11v6M14 11v6" /><path d="M6 7l1 13h10l1-13M9 7V4h6v3" /></>),
} as const;
