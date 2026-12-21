'use client';
import { useState } from 'react';
import type { Calendario } from '@/src/servicos/eventos_associacao';

export function ImagemAgenda({ src, titulo, calendario }: { src?: string | null; titulo: string; calendario: Calendario }) {
  const [falha, setFalha] = useState<string | null>(null);
  const iniciais = titulo.match(/[\p{L}\p{N}]+/gu)?.slice(0, 2).map(p => p.charAt(0).toUpperCase()).join('') || '?';
  return <span className={`agenda-oficial-imagem imagem-${calendario}`} aria-hidden="true">
    {src && falha !== src ? <img src={src} alt="" loading="lazy" onError={() => setFalha(src)} /> : calendario === 'food_truck' ? iniciais : <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.7"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>}
  </span>;
}
