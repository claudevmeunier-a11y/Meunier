import type { ChaveIcone } from './areas';

const PATHS: Record<ChaveIcone, string> = {
  estrela: 'M12 3l2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9z',
  relogio: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3 2',
  moeda: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM9.5 9a2.5 2.5 0 0 1 5 0c0 2.5-5 1.5-5 4a2.5 2.5 0 0 0 5 0',
  confirmar: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM8.5 12.5l2.5 2.5 4.5-5',
  pessoa: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8M4 21v-1a8 8 0 0 1 16 0v1',
  tenis: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM5.6 5.6c3.5 3.5 3.5 9.3 0 12.8M18.4 5.6c-3.5 3.5-3.5 9.3 0 12.8',
  casa: 'M3 10.5 12 3l9 7.5M5 9.5V21h14V9.5',
  saida: 'M15 3h4v18h-4M10 17l-5-5 5-5M5 12h10',
  food_truck: 'M2 6h13v11H2zM15 10h4l3 3v4h-7M5 9h7v3H5M8 19a2 2 0 1 1-4 0 2 2 0 0 1 4 0M20 19a2 2 0 1 1-4 0 2 2 0 0 1 4 0',
  pacote: 'M3 7l9-4 9 4v10l-9 4-9-4V7zM3 7l9 4 9-4M12 11v10',
  megafone: 'M3 10v4h4l8 4V6L7 10H3zM19 9a4 4 0 0 1 0 6',
  livro: 'M4 4h6a2 2 0 0 1 2 2v14a2 2 0 0 0-2-2H4zM20 4h-6a2 2 0 0 0-2 2v14a2 2 0 0 1 2-2h6z',
  site: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18',
  pessoas: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8',
  escudo: 'M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z',
  doc: 'M14 3H6v18h12V7zM14 3v4h4M9 13h6M9 17h6',
  cadeado: 'M5 11h14v10H5zM8 11V7a4 4 0 0 1 8 0v4',
  ajustes: 'M4 7h10M18 7h2M4 17h2M10 17h10M14 4v6M8 14v6',
  caixa: 'M3 8h18v12H3zM8 8V4h8v4M12 12v4',
  calendario: 'M3 5h18v16H3zM3 10h18M8 3v4M16 3v4',
  predio: 'M3 21h18M5 21V8l7-5 7 5v13M9 21v-6h6v6',
  grafico: 'M3 20h18M6 20v-6M11 20V6M16 20v-9M21 20V10',
};

export function Icone({ chave }: { chave: ChaveIcone }) {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={PATHS[chave]} />
    </svg>
  );
}

