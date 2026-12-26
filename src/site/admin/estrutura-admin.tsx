'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { semMenuLateral } from '@/src/painel/departamentos';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ordenarMenu } from './ordenar-menu';
import { Icone } from '../icones';
import type { ChaveIcone } from '../areas';
import { sairAcao } from '../acoes-sessao';
import { BotaoTema } from '../botao-tema';

export type ItemMenuAdmin = { id: string; rotulo: string; href: string; icone: ChaveIcone };

const CHAVE = 'gp-admin-menu-recolhido';

export type AvisosAdmin = {
  naoLidas: number;
  recentes: { chave: string; titulo: string; texto: string; lida: boolean }[];
  abrir: (fd: FormData) => Promise<void>;
  marcarTodas: () => Promise<void>;
};

/** Layout administrativo compartilhado: menu lateral recolhível, cabeçalho verde e área de conteúdo. */
export function EstruturaAdmin({ departamento, itens, nomeUsuario, avisos, ocultarNome = false, inicio = '/admin/painel', topoMenu, rotuloMenu = 'Menu da administração', busca, perfilHref = null, perfilRotulo = 'Meu perfil', semBuscaMenu = false, semTituloMenu = false, fotoUrl = null, menuFornecedor = false, semLateral: semLateralPedido = false, children }: {
  /** Foto do perfil no círculo da conta (sem foto, as iniciais). */
  fotoUrl?: string | null;
  /** Fornecedor: conta estática no topo e perfil no menu lateral. */
  menuFornecedor?: boolean;
  /** Esconde o título "Menu" (fica só o botão de recolher). */
  semTituloMenu?: boolean;
  /** Esconde a caixa "Buscar no menu" (Administrativo e Food Truck). */
  semBuscaMenu?: boolean;
  departamento: string; itens: ItemMenuAdmin[]; nomeUsuario: string;
  /** Sem avisos, o sino não aparece (portal do morador). */
  avisos?: AvisosAdmin;
  /** Mostra só as iniciais no topo. */
  ocultarNome?: boolean;
  /** Destino da logomarca. */
  inicio?: string;
  /** Item fixado no topo do menu, quando difere do destino da logomarca (`inicio`). */
  topoMenu?: string;
  rotuloMenu?: string;
  /** Substitui a busca da administração. */
  busca?: ReactNode | null;
  /**
   * Destino de "Meu perfil" no menu da conta. O padrão é nulo: desde dez/2026 o
   * item fica no menu lateral em todos os perfis, e o avatar do cabeçalho não
   * abre menu nenhum. Continua aqui para um perfil que precise do contrário.
   */
  perfilHref?: string | null;
  /**
   * Sem barra lateral: a navegação é a grade da tela inicial. Usado pelo Gestor
   * do sistema, que entra para controlar a plataforma e não para percorrer
   * módulos. "Sair" muda para o cabeçalho, porque é o único lugar que resta.
   */
  semLateral?: boolean;
  perfilRotulo?: string;
  children: ReactNode;
}) {
  const caminho = usePathname() ?? '';
  // Telas com navegação própria no alto dispensam o menu lateral.
  const semLateral = semLateralPedido || semMenuLateral(caminho ?? '');
  // Onde "Meu perfil" e "Sair" ficam: no menu da foto do perfil nas telas sem menu lateral e no
  // portal do fornecedor; no rodapé do menu lateral nos demais.
  const naConta = semLateral || menuFornecedor;
  const router = useRouter();
  const [recolhido, setRecolhido] = useState(false);
  const [aberto, setAberto] = useState(false); // gaveta no celular
  useEffect(() => {
    try { setRecolhido(localStorage.getItem(CHAVE) === '1'); } catch { /* sem armazenamento */ }
  }, []);
  useEffect(() => { setAberto(false); setFiltro(''); }, [caminho]);
  const [filtro, setFiltro] = useState('');
  // Menu da conta: fecha ao clicar fora dele, ao apertar Esc ou ao trocar de página.
  const contaRef = useRef<HTMLDetailsElement>(null);
  useEffect(() => { if (contaRef.current) contaRef.current.open = false; }, [caminho]);
  useEffect(() => {
    const fora = (e: PointerEvent) => {
      const el = contaRef.current;
      if (el?.open && !el.contains(e.target as Node)) el.open = false;
    };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape' && contaRef.current) contaRef.current.open = false; };
    document.addEventListener('pointerdown', fora);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('pointerdown', fora); document.removeEventListener('keydown', esc); };
  }, []);
  const campoMenu = useRef<HTMLInputElement>(null);
  // Ctrl+K (ou ⌘K) leva à busca no menu; com o menu recolhido, expande antes.
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (semBuscaMenu || !(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== 'k') return;
      e.preventDefault();
      setRecolhido(false);
      if (window.matchMedia('(max-width: 767px)').matches) setAberto(true);
      setTimeout(() => campoMenu.current?.focus(), 50);
    };
    document.addEventListener('keydown', tecla);
    return () => document.removeEventListener('keydown', tecla);
  }, []);
  const semAcento = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const visiveis = (menuFornecedor ? itens : ordenarMenu(itens, topoMenu ?? inicio)).filter((i) => semAcento(i.rotulo).includes(semAcento(filtro.trim())));

  function alternar() {
    if (window.matchMedia('(max-width: 767px)').matches) { setAberto((v) => !v); return; }
    setRecolhido((v) => {
      try { localStorage.setItem(CHAVE, v ? '0' : '1'); } catch { /* sem armazenamento */ }
      return !v;
    });
  }

  const iniciais = nomeUsuario.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]!.toUpperCase()).join('') || '?';

  return (
    <div className={`admin-estrutura${menuFornecedor ? ' admin-fornecedor' : ''}${semLateral ? ' admin-sem-lateral' : ''}${recolhido ? ' is-recolhido' : ''}${aberto ? ' is-aberto' : ''}`}>
      {!semLateral && <aside className="admin-lateral" id="admin-lateral" aria-label={rotuloMenu}>
        <div className="admin-menu-topo">
          {!semTituloMenu && <span className="admin-menu-titulo">Menu</span>}
          <button type="button" className="admin-recolher" onClick={alternar} aria-controls="admin-lateral" aria-expanded={!recolhido} aria-label={recolhido ? 'Expandir menu' : 'Recolher menu'}>
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M9 4v16" /></svg>
          </button>
        </div>
        {!semBuscaMenu && <label className="admin-menu-busca">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
          <input ref={campoMenu} type="search" value={filtro} onChange={(e) => setFiltro(e.target.value)} placeholder="Buscar no menu…" aria-label="Buscar no menu" autoComplete="off"
            onKeyDown={(e) => {
              if (e.key === 'Escape') setFiltro('');
              // Enter abre o primeiro item encontrado.
              if (e.key === 'Enter' && filtro.trim() && visiveis[0]) { e.preventDefault(); router.push(visiveis[0].href); }
            }} />
          <kbd aria-hidden="true">Ctrl K</kbd>
        </label>}
        <nav>
          <ul className="admin-menu">
            {visiveis.map((i) => {
              const ativo = caminho === i.href || (i.href !== '/admin/painel' && i.href !== '/portal' && i.href !== '/portal/food-truck' && caminho.startsWith(i.href)) || (i.id === 'visao_geral' && caminho.startsWith('/admin/servicos'))
                || (i.id === 'food_trucks' && caminho === '/admin/painel' && !itens.some((x) => x.id === 'visao_geral'));
              return (
                <li key={i.id}>
                  {/^https?:\/\//.test(i.href) ? (
                    // Endereço externo: abre em nova aba.
                    <a href={i.href} target="_blank" rel="noopener noreferrer" className="admin-menu-item" title={recolhido ? i.rotulo : undefined}>
                      <Icone chave={i.icone} />
                      <span className="admin-menu-rotulo">{i.rotulo}</span>
                    </a>
                  ) : (
                    <Link href={i.href} className="admin-menu-item" aria-current={ativo ? 'page' : undefined} title={recolhido ? i.rotulo : undefined}>
                      <Icone chave={i.icone} />
                      <span className="admin-menu-rotulo">{i.rotulo}</span>
                    </Link>
                  )}
                </li>
              );
            })}
            {/* Sair: último item do menu lateral, onde ele não está na foto do perfil. */}
            {!naConta && <li><form action={sairAcao} className="admin-saida-form"><button type="submit" className="admin-menu-item admin-saida" title={recolhido ? 'Sair' : undefined}><Icone chave="saida" /><span className="admin-menu-rotulo">Sair</span></button></form></li>}
          </ul>
          {visiveis.length === 0 && <p className="admin-menu-vazio" role="status">Nenhum item encontrado.</p>}
        </nav>
      </aside>}
      {aberto && !semLateral && <button type="button" className="admin-veu" aria-label="Fechar menu" onClick={() => setAberto(false)} />}

      <header className="admin-topo">
        {!semLateral && <button type="button" className="admin-alternar" onClick={alternar} aria-controls="admin-lateral"
          aria-expanded={!recolhido || aberto} aria-label={recolhido ? 'Expandir menu' : 'Recolher menu'}>
          <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16" /></svg>
        </button>}
        <Link href={inicio} className="admin-marca" aria-label="Golden Park Ecolazer Residence — início">
          <img src="/marca/golden-park-ecolazer-texto-branco.png" alt="Golden Park Ecolazer Residence" />
        </Link>
        <span className="admin-departamento" data-area={departamento}>{departamento}</span>
        {/* Busca do cabeçalho: só onde a tela passa uma (portal do morador). Administração e Food Truck seguem sem busca (dez/2026). */}
        {busca ? busca : <span className="admin-topo-espaco" aria-hidden="true" />}
        {!menuFornecedor && <BotaoTema className="botao-tema admin-tema" />}
        {avisos && <details className="admin-notif">
          <summary aria-label={avisos.naoLidas ? `Notificações: ${avisos.naoLidas} não lidas` : 'Notificações'}>
            <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.9 1.9 0 0 0 3.4 0" /></svg>
            {avisos.naoLidas > 0 && <span className="admin-notif-contador" aria-hidden="true">{avisos.naoLidas > 99 ? '99+' : avisos.naoLidas}</span>}
          </summary>
          <div className="admin-notif-painel">
            <div className="admin-notif-topo">
              <strong>Notificações</strong>
              {avisos.naoLidas > 0 && <form action={avisos.marcarTodas}><button type="submit">Marcar todas como lidas</button></form>}
            </div>
            {avisos.recentes.length === 0 && <p className="admin-notif-vazio">Nenhuma notificação.</p>}
            <ul>
              {avisos.recentes.map((n) => (
                <li key={n.chave} className={n.lida ? undefined : 'is-nao-lida'}>
                  <form action={avisos.abrir}>
                    <input type="hidden" name="chave" value={n.chave} />
                    <button type="submit"><strong>{n.titulo}</strong><span>{n.texto}</span></button>
                  </form>
                </li>
              ))}
            </ul>
            <Link href="/admin/notificacoes" className="admin-notif-todas">Ver histórico</Link>
          </div>
        </details>}
        {menuFornecedor && <BotaoTema className="botao-tema admin-tema admin-tema-fornecedor" />}
        {(perfilHref || naConta) ? <details className="admin-conta" ref={contaRef}>
          <summary className={menuFornecedor ? 'admin-conta-identidade' : undefined} aria-label={`Conta de ${nomeUsuario}`}>
            {!ocultarNome && menuFornecedor && <span className="admin-conta-nome" title={nomeUsuario}>{nomeUsuario}</span>}
            <span className="admin-avatar" aria-hidden="true">{fotoUrl ? <img src={fotoUrl} alt="" /> : iniciais}</span>
            {!ocultarNome && !menuFornecedor && <span className="admin-conta-nome">{nomeUsuario}</span>}
          </summary>
          <div className="admin-conta-menu">
            {perfilHref && <Link href={perfilHref}>{perfilRotulo}</Link>}
            {/* "Sair" é o último item, abaixo da foto do perfil. */}
            {naConta && <form action={sairAcao} className="admin-saida-conta">
              <button type="submit" className="admin-saida-botao"><Icone chave="saida" /><span>Sair</span></button>
            </form>}
          </div>
        </details> : <div className="admin-conta admin-conta-fixa">
          <span className="admin-avatar" aria-hidden="true">{fotoUrl ? <img src={fotoUrl} alt="" /> : iniciais}</span>
          {!ocultarNome && <span className="admin-conta-nome">{nomeUsuario}</span>}
        </div>}
      </header>

      <div className="admin-conteudo">{children}</div>
    </div>
  );
}
