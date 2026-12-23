'use client';
import { useEffect, useRef, useState } from 'react';
import './destaques-rotativos.css';

export type Destaque =
  | { tipo: 'evento'; titulo: string; horario: string | null; categoria: string; local: string | null; href?: string; imagem?: string | null }
  | { tipo: 'comunicado'; titulo: string; resumo: string; data: string | null };

const INTERVALO = 6000;

/** Agenda dinâmica da tela inicial do morador: alterna os eventos do dia e os comunicados publicados. */
export function DestaquesRotativos({ itens, dataHoje }: { itens: Destaque[]; dataHoje: string }) {
  const [atual, setAtual] = useState(0);
  const [pausado, setPausado] = useState(false);
  const reduzido = useRef(false);
  useEffect(() => { reduzido.current = window.matchMedia('(prefers-reduced-motion: reduce)').matches; }, []);
  useEffect(() => {
    if (pausado || itens.length < 2 || reduzido.current) return;
    const t = setTimeout(() => setAtual((i) => (i + 1) % itens.length), INTERVALO);
    return () => clearTimeout(t);
  }, [atual, pausado, itens.length]);

  if (itens.length === 0) {
    return (
      <section className="dr" aria-label="Agenda do dia e comunicados">
        <div className="dr-slide dr-vazio"><span className="dr-selo">Hoje · {dataHoje}</span><strong>Nenhum evento hoje e nenhum comunicado publicado.</strong></div>
      </section>
    );
  }
  const ir = (i: number) => setAtual((i + itens.length) % itens.length);
  const item = itens[atual]!;
  return (
    <section className="dr" aria-roledescription="carrossel" aria-label="Agenda do dia e comunicados"
      onMouseEnter={() => setPausado(true)} onMouseLeave={() => setPausado(false)}
      onFocus={() => setPausado(true)} onBlur={() => setPausado(false)}>
      <div className={`dr-slide dr-${item.tipo}`} key={atual} aria-live={pausado ? 'polite' : 'off'} aria-roledescription="slide" aria-label={`${atual + 1} de ${itens.length}`}>
        {item.tipo === 'evento' && item.imagem ? (
          <span className={`dr-imagem${item.categoria === 'Food Truck' ? ' dr-imagem-logo' : ''}`}><img src={item.imagem} alt="" loading="lazy" /></span>
        ) : <span className="dr-icone" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
            <path d={item.tipo === 'evento' ? 'M3 5h18v16H3zM3 10h18M8 3v4M16 3v4' : 'M3 10v4h4l8 4V6L7 10H3zM19 9a4 4 0 0 1 0 6'} />
          </svg>
        </span>}
        <div className="dr-texto">
          {item.tipo === 'evento' ? (
            <>
              <span className="dr-selo">Hoje · {item.horario ?? 'Dia todo'} · {item.categoria}</span>
              <strong>{item.titulo}</strong>
              {item.local && <small>{item.local}</small>}
            </>
          ) : (
            <>
              <span className="dr-selo">Comunicado{item.data ? ` · ${item.data}` : ''}</span>
              <strong>{item.titulo}</strong>
              {item.resumo && <small>{item.resumo}</small>}
            </>
          )}
        </div>
        {!pausado && itens.length > 1 && <span className="dr-progresso" aria-hidden="true" style={{ animationDuration: `${INTERVALO}ms` }} />}
        {/* O evento inteiro é clicável e leva à agenda completa. */}
        {item.tipo === 'evento' && item.href && <a className="dr-link-total" href={item.href} aria-label={`Ver a agenda completa: ${item.titulo}`} />}
      </div>
      {itens.length > 1 && (
        <div className="dr-controles">
          <button type="button" onClick={() => ir(atual - 1)} aria-label="Anterior">‹</button>
          <div className="dr-pontos">
            {itens.map((d, i) => (
              <button key={i} type="button" className={`dr-ponto dr-ponto-${d.tipo}`} aria-label={`Ir para ${d.tipo === 'evento' ? 'evento' : 'comunicado'}: ${d.titulo}`} aria-current={i === atual} onClick={() => ir(i)} />
            ))}
          </div>
          <button type="button" onClick={() => ir(atual + 1)} aria-label="Próximo">›</button>
        </div>
      )}
    </section>
  );
}
