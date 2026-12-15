const CAMINHO = '/admin/food-truck';

/** Volta para a tela de origem dentro da central (somente caminhos internos de /admin/food-truck). */
export function destinoSeguro(retorno: unknown): string {
  const r = typeof retorno === 'string' ? retorno : '';
  return /^\/admin\/food-truck(\/[a-z-]+)?(\?[\w=&%.-]*)?$/.test(r) ? r : CAMINHO;
}

