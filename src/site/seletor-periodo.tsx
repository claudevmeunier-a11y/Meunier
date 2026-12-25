'use client';

import { useRouter } from 'next/navigation';
import { useTransition } from 'react';

/**
 * Escolhe o recorte do painel: todas as competências publicadas ou uma delas.
 *
 * A navegação é por query (`?mes=AAAA-MM`), e não por estado no cliente, para o
 * recorte sobreviver ao recarregar e poder ser mandado por link a outra pessoa.
 */
export function SeletorPeriodo({
  meses,
  atual,
  rotulo,
}: {
  /** Competências disponíveis, AAAA-MM, da mais antiga para a mais recente. */
  meses: { valor: string; rotulo: string }[];
  /** Competência escolhida, ou vazio para todas. */
  atual: string;
  /** Texto do item que traz tudo de volta. */
  rotulo: string;
}) {
  const router = useRouter();
  const [carregando, iniciar] = useTransition();

  return (
    <label className="rf-seletor">
      <span>Período</span>
      <select
        value={atual}
        aria-label="Período do painel"
        disabled={carregando}
        onChange={(e) => {
          const escolhido = e.target.value;
          iniciar(() => router.push(escolhido ? `?mes=${escolhido}` : '?'));
        }}
      >
        <option value="">{rotulo}</option>
        {meses.map((m) => (
          <option key={m.valor} value={m.valor}>{m.rotulo}</option>
        ))}
      </select>
    </label>
  );
}
