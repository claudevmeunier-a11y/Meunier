import 'server-only';
import { comOrganizacao } from '@/src/nucleo/db';
import { permissoesEfetivas, type Contexto } from '@/src/autorizacao/permissoes';
import { obterPool } from '@/src/nucleo/pool';

/**
 * Página inicial depois do login. Contas de Food Truck (sem portal do morador)
 * vão direto para o módulo; as demais vão para os cartões do portal.
 * O Gestor do sistema vai para a Visão geral (Painel administrativo).
 * Cada tela continua checando as permissões no servidor.
 */
export async function areaInicialDoContexto(ctx: Contexto): Promise<string> {
  const permissoes = await comOrganizacao(obterPool(), ctx.organizacaoId, (c) => permissoesEfetivas(c, ctx));
  return areaInicialDasPermissoes(permissoes);
}

/** A mesma decisão, para quem já tem as permissões em mãos e não precisa consultar de novo. */
export function areaInicialDasPermissoes(permissoes: ReadonlySet<string>): string {
  if (permissoes.has('sistema.configurar')) return '/admin/painel';
  // Quem administra entra no painel, que é a tela de trabalho dele. Antes caía no portal do
  // morador, porque o administrador também tem `portal.acessar`.
  if (permissoes.has('gestao.mapa') && (permissoes.has('ocorrencias.administrar') || permissoes.has('servicos.decidir'))) {
    return '/admin/painel';
  }
  // Diretoria: a tela dela é a constelação dos setores. Perfil de consulta, sem as permissões
  // operacionais do administrador.
  if (permissoes.has('gestao.mapa')) return '/diretoria/mapa';
  // Setor de Obras e Jurídico (contas sem portal do morador) entram direto no seu trabalho.
  if (!permissoes.has('portal.acessar') && permissoes.has('obras.processos')) return '/admin/projetos';
  if (!permissoes.has('portal.acessar') && permissoes.has('obras.juridico')) return '/admin/projetos/processos';
  if (!permissoes.has('portal.acessar') && permissoes.has('food_truck.agendar')) return '/portal/food-truck';
  return '/portal';
}
