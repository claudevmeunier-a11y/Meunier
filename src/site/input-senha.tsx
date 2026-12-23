'use client';
import { useState, type InputHTMLAttributes } from 'react';

/** Campo de senha com botão de olho para mostrar ou ocultar o texto digitado (padrão de todas as telas). */
export function InputSenha(props: Omit<InputHTMLAttributes<HTMLInputElement>, 'type'>) {
  const [visivel, setVisivel] = useState(false);
  return (
    <span className="input-senha">
      <input {...props} type={visivel ? 'text' : 'password'} autoCapitalize="none" spellCheck={false} />
      <button type="button" className="input-senha-olho" onClick={() => setVisivel((v) => !v)}
        aria-label={visivel ? 'Ocultar senha' : 'Mostrar senha'} aria-pressed={visivel} title={visivel ? 'Ocultar senha' : 'Mostrar senha'}>
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" />
          {visivel && <path d="M3 3l18 18" />}
        </svg>
      </button>
    </span>
  );
}
