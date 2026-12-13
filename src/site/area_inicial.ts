import 'server-only';

/**
 * Depois do login, todas as contas vão para a página inicial (cartões por perfil).
 * Cada tela continua checando as permissões no servidor.
 */
export async function areaInicial(): Promise<string> {
  return '/portal';
}
