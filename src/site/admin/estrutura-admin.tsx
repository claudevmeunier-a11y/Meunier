'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { Icone } from '../icones';
import type { ChaveIcone } from '../areas';
import { sairAcao } from '../acoes-sessao';

export type ItemMenuAdmin = { id: string; rotulo: string; href: string; icone: ChaveIcone };

const CHAVE = 'gp-admin-menu-recolhido';

/** Layout administrativo compartilhado: menu lateral recolhível, cabeçalho verde e área de conteúdo. */
export function EstruturaAdmin({ departamento, itens, nomeUsuario, children }: {
  departamento: string; itens: ItemMenuAdmin[]; nomeUsuario: string; children: ReactNode;
}) {
  const caminho = usePathname() ?? '';
  const [recolhido, setRecolhido] = useState(false);
  const [aberto, setAberto] = useState(false); // gaveta no celular
  useEffect(() => {
    try { setRecolhido(localStorage.getItem(CHAVE) === '1'); } catch { /* sem armazenamento */ }
  }, []);
  useEffect(() => { setAberto(false); }, [caminho]);

  function alternar() {
    if (window.matchMedia('(max-width: 767px)').matches) { setAberto((v) => !v); return; }
    setRecolhido((v) => {
      try { localStorage.setItem(CHAVE, v ? '0' : '1'); } catch { /* sem armazenamento */ }
      return !v;
    });
  }

  const iniciais = nomeUsuario.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]!.toUpperCase()).join('') || '?';

  return (
    <div className={`admin-estrutura${recolhido ? ' is-recolhido' : ''}${aberto ? ' is-aberto' : ''}`}>
      <aside className="admin-lateral" id="admin-lateral" aria-label="Menu da administração">
        <Link href="/admin/painel" className="admin-marca" aria-label="Golden Park Ecolazer Residence — painel">
          <img src="/marca/golden-park-ecolazer.png" alt="Golden Park Ecolazer Residence" />
        </Link>
        <nav>
          <ul className="admin-menu">
            {itens.map((i) => {
              const ativo = caminho === i.href || (i.href !== '/admin/painel' && caminho.startsWith(i.href)) || (i.id === 'solicitacoes' && caminho.startsWith('/admin/servicos'));
              return (
                <li key={i.id}>
                  <Link href={i.href} className="admin-menu-item" aria-current={ativo ? 'page' : undefined} title={recolhido ? i.rotulo : undefined}>
                    <Icone chave={i.icone} />
                    <span className="admin-menu-rotulo">{i.rotulo}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      </aside>
      {aberto && <button type="button" className="admin-veu" aria-label="Fechar menu" onClick={() => setAberto(false)} />}

      <header className="admin-topo">
        <button type="button" className="admin-alternar" onClick={alternar} aria-controls="admin-lateral"
          aria-expanded={!recolhido || aberto} aria-label={recolhido ? 'Expandir menu' : 'Recolher menu'}>
          <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16" /></svg>
        </button>
        <span className="admin-departamento">{departamento}</span>
        <form className="admin-busca" action="/admin/busca" role="search">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
          <label className="sr-only" htmlFor="admin-busca-campo">Buscar</label>
          <input id="admin-busca-campo" name="q" type="search" minLength={2} maxLength={60} placeholder="Buscar unidade ou protocolo" autoComplete="off" />
        </form>
        <details className="admin-conta">
          <summary>
            <span className="admin-avatar" aria-hidden="true">{iniciais}</span>
            <span className="admin-conta-nome">{nomeUsuario}</span>
          </summary>
          <div className="admin-conta-menu">
            <Link href="/meu-perfil">Meu perfil</Link>
            <form action={sairAcao}><button type="submit">Sair</button></form>
          </div>
        </details>
      </header>

      <div className="admin-conteudo">{children}</div>
    </div>
  );
}
