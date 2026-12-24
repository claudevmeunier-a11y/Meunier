'use client';

import { useEffect, useRef, useState } from 'react';

/**
 * Valor em reais que conta de zero até o número, ao abrir a tela.
 * A contagem em dinheiro não cabe no truque de CSS usado pelos números inteiros
 * (counter não formata milhar nem centavo em português), então aqui há um pouco de
 * JavaScript. Quem pediu menos animação no sistema vê o valor final direto.
 */
export function ValorAnimado({
  valor,
  casas = 0,
  duracao = 1100,
}: {
  valor: number;
  casas?: number;
  duracao?: number;
}) {
  const formato = new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: casas,
    maximumFractionDigits: casas,
  });
  const [atual, setAtual] = useState(valor);
  const quadro = useRef<number | null>(null);

  useEffect(() => {
    const reduzido = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduzido || duracao <= 0) {
      setAtual(valor);
      return;
    }
    const inicio = performance.now();
    const passo = (agora: number) => {
      const t = Math.min(1, (agora - inicio) / duracao);
      // Mesma curva das animações de CSS dos infográficos, para o conjunto andar junto.
      const suave = 1 - Math.pow(1 - t, 3);
      setAtual(valor * suave);
      if (t < 1) quadro.current = requestAnimationFrame(passo);
    };
    setAtual(0);
    quadro.current = requestAnimationFrame(passo);
    return () => {
      if (quadro.current !== null) cancelAnimationFrame(quadro.current);
    };
  }, [valor, duracao]);

  // O valor final fica legível para leitor de tela desde o primeiro instante.
  return (
    <>
      <span aria-hidden="true">{formato.format(atual)}</span>
      <span className="sr-only">{formato.format(valor)}</span>
    </>
  );
}

/** Percentual que conta até o valor, com uma casa decimal. */
export function PercentualAnimado({ valor, duracao = 1100 }: { valor: number; duracao?: number }) {
  const [atual, setAtual] = useState(valor);
  const quadro = useRef<number | null>(null);

  useEffect(() => {
    const reduzido = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduzido || duracao <= 0) {
      setAtual(valor);
      return;
    }
    const inicio = performance.now();
    const passo = (agora: number) => {
      const t = Math.min(1, (agora - inicio) / duracao);
      setAtual(valor * (1 - Math.pow(1 - t, 3)));
      if (t < 1) quadro.current = requestAnimationFrame(passo);
    };
    setAtual(0);
    quadro.current = requestAnimationFrame(passo);
    return () => {
      if (quadro.current !== null) cancelAnimationFrame(quadro.current);
    };
  }, [valor, duracao]);

  const texto = (v: number) => `${v.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`;
  return (
    <>
      <span aria-hidden="true">{texto(atual)}</span>
      <span className="sr-only">{texto(valor)}</span>
    </>
  );
}
