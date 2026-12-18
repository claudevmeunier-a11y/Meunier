'use client';
import { useEffect, useState } from 'react';
import { COOKIE_TEMA, type Tema } from './tema';

/** Alterna entre modo claro e escuro e guarda a escolha neste navegador por um ano. */
export function BotaoTema({ className, comRotulo = false }: { className: string; comRotulo?: boolean }) {
  const [tema, setTema] = useState<Tema>('claro');
  useEffect(() => { setTema(document.documentElement.dataset.tema === 'escuro' ? 'escuro' : 'claro'); }, []);
  const proximo: Tema = tema === 'escuro' ? 'claro' : 'escuro';
  const rotulo = `Usar modo ${proximo}`;
  function alternar() {
    document.documentElement.dataset.tema = proximo;
    document.cookie = `${COOKIE_TEMA}=${proximo}; path=/; max-age=31536000; samesite=lax${location.protocol === 'https:' ? '; secure' : ''}`;
    setTema(proximo);
  }
  const icone = (
    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {tema === 'escuro'
        ? <><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></>
        : <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z" />}
    </svg>
  );
  return (
    <button type="button" className={className} onClick={alternar} aria-label={rotulo} title={rotulo}>
      {comRotulo ? <><span className="barra-inferior-icone">{icone}</span><span>{proximo === 'escuro' ? 'Escuro' : 'Claro'}</span></> : icone}
    </button>
  );
}
