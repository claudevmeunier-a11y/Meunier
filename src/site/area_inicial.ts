import 'server-only';
import { comOrganizacao } from '../nucleo/db';
import { obterPool } from '../nucleo/pool';
import { permissoesEfetivas } from '../autorizacao/permissoes';
import { sessaoBase } from './sessao';

/** Área inicial de quem já entrou, pelo cadastro. As telas continuam checando permissões. */
export async function areaInicial(): Promise<string> {
  const sessao = await sessaoBase();
  if (!sessao) return '/portal';
  const permissoes = await comOrganizacao(obterPool(), sessao.ctx.organizacaoId, (c) => permissoesEfetivas(c, sessao.ctx));
  if (permissoes.has('usuarios.ver')) return '/admin/usuarios';
  if (permissoes.has('mudancas.obras')) return '/admin/servicos';
  if (permissoes.has('posse.verificar')) return '/admin/posse';
  return '/portal';
}
