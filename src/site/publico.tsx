import type { ReactNode } from 'react';
import { periodosAtendimento } from './localizacao';

/** Componentes das páginas públicas (Localização e Fale conosco): mesmo título, cartão, botão, ícones e horário. */

const SVG = (filhos: ReactNode, tamanho = 22) => (
  <svg viewBox="0 0 24 24" width={tamanho} height={tamanho} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{filhos}</svg>
);

export const ICONES_PUBLICOS = {
  local: SVG(<><path d="M12 22s7-6.2 7-12a7 7 0 1 0-14 0c0 5.8 7 12 7 12z" /><circle cx="12" cy="10" r="2.5" /></>),
  relogio: SVG(<><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>),
  email: SVG(<><rect x="2.5" y="4.5" width="19" height="15" rx="2" /><path d="m21.5 6.5-9.5 7-9.5-7" /></>),
  // Balão do WhatsApp em traço linear (sem preenchimento), na cor do texto atual.
  whatsapp: SVG(<><path d="M3.5 20.5l1.3-4.2A8.5 8.5 0 1 1 8 19.4z" /><path d="M9 8.6c.2 2.9 3.1 5.8 6 6l1.2-1.3-1.9-1-1 .8c-.9-.4-1.9-1.4-2.3-2.3l.8-1-1-1.9z" /></>),
  navegar: SVG(<path d="M3 11l18-8-8 18-2-8-8-2z" />, 20),
  enviar: SVG(<><path d="M22 2 11 13" /><path d="M22 2 15 22l-4-9-9-4z" /></>, 20),
} as const;

export function TituloPublico({ titulo, subtitulo }: { titulo: string; subtitulo?: string }) {
  return (
    <div className="pub-titulo">
      <h1>{titulo}</h1>
      <span className="pub-titulo-linha" aria-hidden="true" />
      {subtitulo && <p>{subtitulo}</p>}
    </div>
  );
}

export function TituloCartao({ icone, children }: { icone: keyof typeof ICONES_PUBLICOS; children: ReactNode }) {
  return <h2 className="pub-cartao-titulo">{ICONES_PUBLICOS[icone]}{children}</h2>;
}

export function BotaoPublico({ href, icone, children, externo }: { href: string; icone: keyof typeof ICONES_PUBLICOS; children: ReactNode; externo?: boolean }) {
  return (
    <a className="pub-botao" href={href} {...(externo ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>
      {ICONES_PUBLICOS[icone]}
      {children}
    </a>
  );
}

/** Horário de atendimento a partir do texto institucional único (conteúdo do site). Sem formato reconhecido, mostra o texto original. */
export function HorarioAtendimento({ texto }: { texto: string }) {
  const periodos = periodosAtendimento(texto);
  if (!periodos) return <p>{texto}</p>;
  return (
    <dl className="pub-horarios">
      {periodos.map((p, i) => (
        <div key={p.dias} className={i > 0 ? 'pub-horarios-divisao' : undefined}>
          <dt>{p.dias}</dt>
          <dd className={p.fechado ? 'pub-fechado' : 'pub-aberto'}>{p.fechado ? 'Fechado' : p.horario}</dd>
          {!p.fechado && <dd className="pub-nota">Atendimento contínuo, sem fechamento para almoço.</dd>}
        </div>
      ))}
    </dl>
  );
}
