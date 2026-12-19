'use client';
import { useState } from 'react';

/** Ícone neutro de food truck, usado sem foto ou quando a foto não carrega. */
function IconeFoodTruck() {
  return (
    <svg viewBox="0 0 24 24" width="34" height="34" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="2" y="7" width="13" height="10" rx="1.5" /><path d="M15 10h4l3 3v4h-7" /><circle cx="6.5" cy="17.5" r="1.6" /><circle cx="17.5" cy="17.5" r="1.6" /><path d="M5 10h6" />
    </svg>
  );
}

/** Foto de perfil (ou logomarca) do fornecedor, circular e sem cortar (object-fit: contain). */
export function FotoFornecedor({ src, nome, tamanho = 'normal' }: { src: string | null; nome: string; tamanho?: 'normal' | 'pequena' }) {
  const [falhou, setFalhou] = useState(false);
  // Sem foto (ou falha ao carregar): iniciais do nome comercial; sem nome, ícone neutro de food truck.
  const iniciais = nome.split(/\s+/).filter((p) => /[\p{L}\p{N}]/u.test(p)).slice(0, 2).map((p) => p[0]!.toUpperCase()).join('');
  return (
    <span className={`ft-foto ft-foto-${tamanho}`}>
      {src && !falhou
        ? <img src={src} alt={`Foto de ${nome}`} loading="lazy" decoding="async" onError={() => setFalhou(true)} />
        : iniciais ? <span className="ft-foto-iniciais" aria-hidden="true">{iniciais}</span> : <IconeFoodTruck />}
    </span>
  );
}
