'use client';
import type { ReactNode } from 'react';

/** Botão de envio que pede confirmação antes de uma operação destrutiva. */
export function BotaoConfirmar({ mensagem, className, children }: { mensagem: string; className?: string; children: ReactNode }) {
  return (
    <button type="submit" className={className} onClick={(e) => { if (!window.confirm(mensagem)) e.preventDefault(); }}>
      {children}
    </button>
  );
}
