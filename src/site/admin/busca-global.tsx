'use client';
import { useRouter } from 'next/navigation';
import { useEffect, useId, useRef, useState } from 'react';

type Resultado = { grupo: string; titulo: string; detalhe: string; href: string };

/**
 * Busca global com sugestões: espera 300 ms após a digitação, agrupa por categoria e permite navegar pelo teclado
 * (setas, Enter, Esc). Sem JavaScript, o formulário continua levando à página /admin/busca.
 */
export function BuscaGlobal() {
  const router = useRouter();
  const id = useId();
  const [termo, setTermo] = useState('');
  const [itens, setItens] = useState<Resultado[]>([]);
  const [estado, setEstado] = useState<'ocioso' | 'carregando' | 'pronto' | 'erro'>('ocioso');
  const [ativo, setAtivo] = useState(-1);
  const [aberto, setAberto] = useState(false);
  const caixa = useRef<HTMLFormElement>(null);

  useEffect(() => {
    const t = termo.trim();
    if (t.length < 2) { setItens([]); setEstado('ocioso'); return; }
    const controle = new AbortController();
    setEstado('carregando');
    const espera = setTimeout(async () => {
      try {
        const r = await fetch(`/admin/busca/sugestoes?q=${encodeURIComponent(t)}`, { signal: controle.signal, cache: 'no-store' });
        if (!r.ok) throw new Error(String(r.status));
        const dados = (await r.json()) as { resultados: Resultado[] };
        setItens(dados.resultados); setAtivo(-1); setEstado('pronto');
      } catch (e) {
        if ((e as Error).name !== 'AbortError') setEstado('erro');
      }
    }, 300);
    return () => { clearTimeout(espera); controle.abort(); };
  }, [termo]);

  useEffect(() => {
    const fora = (e: MouseEvent) => { if (!caixa.current?.contains(e.target as Node)) setAberto(false); };
    document.addEventListener('mousedown', fora);
    return () => document.removeEventListener('mousedown', fora);
  }, []);

  function abrir(r: Resultado) { setAberto(false); setTermo(''); router.push(r.href); }

  function teclado(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'ArrowDown') { e.preventDefault(); setAberto(true); setAtivo((a) => Math.min(itens.length - 1, a + 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setAtivo((a) => Math.max(-1, a - 1)); }
    else if (e.key === 'Escape') { setAberto(false); setAtivo(-1); }
    else if (e.key === 'Enter' && ativo >= 0 && itens[ativo]) { e.preventDefault(); abrir(itens[ativo]); }
  }

  const mostrar = aberto && termo.trim().length >= 2;
  const grupos = [...new Set(itens.map((i) => i.grupo))];
  return (
    <form ref={caixa} className="admin-busca" action="/admin/busca" role="search">
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
      <label className="sr-only" htmlFor={`${id}-campo`}>Buscar unidade, morador ou protocolo</label>
      <input
        id={`${id}-campo`} name="q" type="search" minLength={2} maxLength={60} autoComplete="off"
        placeholder="Buscar unidade, morador ou protocolo" value={termo}
        onChange={(e) => { setTermo(e.target.value); setAberto(true); }} onFocus={() => setAberto(true)} onKeyDown={teclado}
        role="combobox" aria-expanded={mostrar} aria-controls={`${id}-lista`} aria-autocomplete="list"
        aria-activedescendant={ativo >= 0 ? `${id}-op-${ativo}` : undefined}
      />
      {estado === 'carregando' && <span className="admin-busca-carregando" role="status" aria-label="Buscando" />}
      {mostrar && (
        <div className="admin-busca-sugestoes" id={`${id}-lista`} role="listbox" aria-label="Sugestões">
          {estado === 'erro' && <p className="admin-busca-msg">Não foi possível buscar agora.</p>}
          {estado === 'pronto' && itens.length === 0 && <p className="admin-busca-msg">Nenhum resultado para “{termo.trim()}”.</p>}
          {estado === 'carregando' && itens.length === 0 && <p className="admin-busca-msg">Buscando…</p>}
          {grupos.map((g) => (
            <div key={g} role="group" aria-label={g}>
              <p className="admin-busca-grupo">{g}</p>
              {itens.map((r, i) => r.grupo !== g ? null : (
                <div key={i} id={`${id}-op-${i}`} role="option" aria-selected={i === ativo}
                  className={`admin-busca-op${i === ativo ? ' is-ativo' : ''}`}
                  onMouseDown={(e) => { e.preventDefault(); abrir(r); }} onMouseEnter={() => setAtivo(i)}>
                  <strong>{r.titulo}</strong><span>{r.detalhe}</span>
                </div>
              ))}
            </div>
          ))}
          {itens.length > 0 && <button type="submit" className="admin-busca-todos">Ver todos os resultados</button>}
        </div>
      )}
    </form>
  );
}
