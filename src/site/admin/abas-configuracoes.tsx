import Link from 'next/link';

/** Abas de Configurações: geral e Conteúdo do site (só para quem tem conteudo.ver). */
export function AbasConfiguracoes({ atual, podeSite }: { atual: 'geral' | 'conteudo'; podeSite: boolean }) {
  if (!podeSite) return null;
  return (
    <nav className="lista-filtros" aria-label="Seções de configurações">
      <Link href="/admin/configuracoes" aria-current={atual === 'geral' ? 'page' : undefined}>Configurações gerais</Link>
      <Link href="/admin/configuracoes/conteudo" aria-current={atual === 'conteudo' ? 'page' : undefined}>Conteúdo do site</Link>
    </nav>
  );
}
