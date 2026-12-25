import type { Estrela } from '@/src/servicos/food_truck_avaliacoes';

/**
 * As cinco estrelas de uma nota. A meia estrela é desenhada com um gradiente que corta no meio,
 * e não com duas imagens sobrepostas: assim a estrela parcial tem exatamente o mesmo contorno das
 * outras, que é o que faz o 4,5 ser lido como "quatro e meia" e não como um desenho torto.
 */
export function Estrelas({ estrelas, tamanho = 28, rotulo }: { estrelas: Estrela[]; tamanho?: number; rotulo: string }) {
  return (
    <span className="av-estrelas" role="img" aria-label={rotulo}>
      {estrelas.map((e, i) => (
        <svg key={i} className={`av-estrela av-estrela-${e}`} width={tamanho} height={tamanho} viewBox="0 0 24 24" aria-hidden="true">
          {e === 'meia' && (
            <defs>
              <linearGradient id={`av-meia-${i}`}>
                <stop offset="50%" stopColor="currentColor" />
                <stop offset="50%" stopColor="transparent" />
              </linearGradient>
            </defs>
          )}
          <path
            d="M12 2.6l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5-5.8-3.1-5.8 3.1 1.1-6.5L2.6 9.4l6.5-.9z"
            fill={e === 'cheia' ? 'currentColor' : e === 'meia' ? `url(#av-meia-${i})` : 'none'}
            stroke="currentColor"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
        </svg>
      ))}
    </span>
  );
}
