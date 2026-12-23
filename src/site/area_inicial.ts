import 'server-only';
import { comOrganizacao } from '@/src/nucleo/db';
import { permissoesEfetivas, type Contexto } from '@/src/autorizacao/permissoes';
import { destinoInicial } from './perfil-inicial';
import { obterPool } from '@/src/nucleo/pool';

/**
 * Página inicial depois do login. Contas de Food Truck (sem portal do morador)
 * vão direto para o módulo; as demais vão para os cartões do portal.
 * O Gestor do sistema vai para a Visão geral (Painel administrativo).
 * Cada tela continua checando as permissões no servidor.
 */
export async function areaInicialDoContexto(ctx: Contexto): Promise<string> {
  const permissoes = await comOrganizacao(obterPool(), ctx.organizacaoId, (c) => permissoesEfetivas(c, ctx));
  return destinoInicial(permissoes);
}
