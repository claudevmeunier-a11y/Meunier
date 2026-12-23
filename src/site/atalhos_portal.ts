import type pg from 'pg';
import { funcionalidadesDaConta, type Funcionalidade } from '../identidade/funcionalidades';

export type Atalho = Pick<Funcionalidade, 'href' | 'titulo' | 'grupo' | 'icone'>;
const INFORMACOES: Atalho = { href: '/portal/informacoes', titulo: 'Informações', grupo: 'Portal', icone: 'grafico' };
const FINANCEIRO: Atalho = { href: '/portal/financeiro', titulo: 'Prestação de contas', grupo: 'Portal', icone: 'moeda' };
const FAQ_ATALHO: Atalho = { href: '/portal/faq', titulo: 'FAQ', grupo: 'Portal', icone: 'livro' };

/** Atalhos que a conta pode usar. O aviso de saída fica dentro de "Minha unidade" (não aparece no menu nem no acesso rápido); o FAQ fecha a lista. */
export async function atalhosDaConta(pool: pg.Pool, permissoes: ReadonlySet<string>): Promise<Atalho[]> {
  const todos: Atalho[] = (await funcionalidadesDaConta(pool, permissoes)).filter((i) => i.href !== '/portal');
  const saida = (a: Atalho) => a.href === '/portal/saida';
  const portal = permissoes.has('portal.acessar');
  return [
    ...todos.filter((a) => a.grupo === 'Administração'),
    ...todos.filter((a) => a.grupo === 'Portal' && !saida(a)), ...(portal ? [FINANCEIRO, INFORMACOES] : []),
    ...(portal ? [FAQ_ATALHO] : []),
  ];
}
