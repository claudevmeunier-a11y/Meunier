/**
 * Itens do menu público. Conforme a spec, não há Conheça o Golden, eventos internos nem biblioteca pública.
 * `pronto: false` oculta o item até a funcionalidade estar disponível (sem aviso de "em breve").
 */
export const MENU = [
  { href: '/estrutura', rotulo: 'Nossa estrutura', pronto: false },
  { href: '/servicos', rotulo: 'Serviços', pronto: false },
  { href: '/servicos-online', rotulo: 'Serviços online', pronto: false },
  { href: '/localizacao', rotulo: 'Localização', pronto: true },
  { href: '/contato', rotulo: 'Contato', pronto: true },
  { href: '/portal', rotulo: 'Acesso ao portal', pronto: false },
] as const;

export const MENU_VISIVEL = MENU.filter((item) => item.pronto);
