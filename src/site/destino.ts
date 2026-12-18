/** Só aceita caminhos internos do próprio site (evita redirecionamento para outro domínio). */
export function destinoSeguro(destino: unknown): string {
  if (typeof destino !== 'string') return '/admin/configuracoes/conteudo';
  if (!destino.startsWith('/') || destino.startsWith('//') || destino.includes('\\')) return '/admin/configuracoes/conteudo';
  return destino;
}
