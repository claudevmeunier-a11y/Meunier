'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import type { AreaLogada } from './areas';
import { Icone } from './icones';

/**
 * Menu lateral. Três estados: aberto (ícones com rótulos), recolhido (só ícones, com nome ao passar o mouse)
 * e oculto (só um botão para mostrar o menu de novo). A escolha vale só para esta página.
 */
export function BarraLateral({ itens }: { itens: AreaLogada[] }) {
  const [estado, setEstado] = useState<'aberto' | 'recolhido' | 'oculto'>('aberto');
  const caminho = usePathname();
  if (estado === 'oculto') {
    return (
      <button type="button" className="menu-lateral-mostrar" onClick={() => setEstado('aberto')}>
        Mostrar menu
      </button>
    );
  }
  const recolhido = estado === 'recolhido';
  const grupos = [...new Set(itens.map((i) => i.grupo))];
  return (
    <aside className={`menu-lateral${recolhido ? ' recolhido' : ''}`} aria-label="Áreas da conta">
      <div className="menu-lateral-topo">
        <button
          type="button"
          aria-expanded={!recolhido}
          aria-label={recolhido ? 'Expandir menu' : 'Recolher menu'}
          onClick={() => setEstado(recolhido ? 'aberto' : 'recolhido')}
        >
          {recolhido ? '›' : '‹ Recolher'}
        </button>
        <button type="button" className="ocultar-texto" onClick={() => setEstado('oculto')}>
          Ocultar
        </button>
      </div>
      {grupos.map((grupo) => (
        <div key={grupo} className="menu-lateral-grupo">
          {!recolhido && <h2>{grupo}</h2>}
          <ul>
            {itens.filter((i) => i.grupo === grupo).map((i) => {
              const atual = caminho === i.href;
              return (
                <li key={i.href}>
                  <Link href={i.href} title={i.titulo} aria-label={recolhido ? i.titulo : undefined} aria-current={atual ? 'page' : undefined}>
                    <Icone chave={i.icone} />
                    <span>{i.titulo}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </aside>
  );
}
