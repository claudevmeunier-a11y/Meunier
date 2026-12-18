/**
 * Regra para todos os perfis: o menu lateral fica em ordem alfabética (pt-BR, sem diferenciar acentos).
 * A tela inicial do perfil (href igual a `inicio`) fica sempre no topo.
 */
export function ordenarMenu<T extends { rotulo: string; href: string }>(itens: readonly T[], inicio?: string): T[] {
  const ordenados = [...itens].sort((a, b) => a.rotulo.localeCompare(b.rotulo, 'pt-BR', { sensitivity: 'base' }));
  const i = ordenados.findIndex((x) => x.href === inicio);
  if (i > 0) ordenados.unshift(...ordenados.splice(i, 1));
  return ordenados;
}
