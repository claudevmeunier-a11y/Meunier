import type { ReactNode } from 'react';
import { comOrganizacao } from '@/src/nucleo/db';
import { obterPool } from '@/src/nucleo/pool';
import { permissoesEfetivas, type Contexto } from '@/src/autorizacao/permissoes';
import { nomeDeBoasVindasDaConta } from '@/src/identidade/nomes';
import { urlFotoPerfil } from '@/src/identidade/foto_perfil';
import { DEPARTAMENTOS, MENU_ADMINISTRATIVO_LIBERADO, navegacaoPermitida } from '@/src/painel/departamentos';
import { EstruturaAdmin } from './estrutura-admin';
import { notificacoesAdministracao } from '@/src/painel/notificacoes';
import { hojeSaoPaulo } from '@/src/painel/datas';
import { abrirNotificacaoAcao, marcarTodasLidasAcao } from '@/app/admin/notificacoes/acoes';
import { areaInicialDasPermissoes } from '../area_inicial';

/** Monta o layout administrativo do departamento com o menu filtrado pelas permissões da conta. */
export async function LayoutAdmin({ ctx, departamento = 'administracao', semLateral = false, children }: { ctx: Contexto; departamento?: string; semLateral?: boolean; children: ReactNode }) {
  const dep = DEPARTAMENTOS[departamento]!;
  const [permissoes, nome] = await Promise.all([
    comOrganizacao(obterPool(), ctx.organizacaoId, (c) => permissoesEfetivas(c, ctx)),
    nomeDeBoasVindasDaConta(obterPool(), ctx.usuarioId),
  ]);
  let notificacoes: Awaited<ReturnType<typeof notificacoesAdministracao>> = [];
  try { notificacoes = await notificacoesAdministracao(obterPool(), ctx, hojeSaoPaulo()); } catch { /* o sino fica vazio */ }
  const avisos = {
    naoLidas: notificacoes.filter((n) => !n.lida).length,
    recentes: notificacoes.slice(0, 6).map(({ chave, titulo, texto, lida }) => ({ chave, titulo, texto, lida })),
    abrir: abrirNotificacaoAcao,
    marcarTodas: marcarTodasLidasAcao,
  };
  // Gestor do sistema: o topo mostra o perfil logado, sem repetir o nome, e a logomarca volta ao início dele.
  const gestor = permissoes.has('sistema.configurar');
  const itens = [
    ...navegacaoPermitida(dep, permissoes)
      .filter((i) => gestor || MENU_ADMINISTRATIVO_LIBERADO.includes(i.id))
      .map(({ id, rotulo, href, icone }) => ({ id, rotulo, href, icone })),
    // "Meu perfil" no menu lateral, como em todos os perfis. `ordenarMenu` o põe
    // na ordem alfabética junto com os demais.
    { id: 'meu-perfil', rotulo: 'Meu perfil', href: '/meu-perfil', icone: 'pessoa' as const },
  ];
  // O gestor navega pela grade da tela inicial: sem lateral, e a logomarca volta
  // para a grade em vez de ir ao portal do morador.
  return <EstruturaAdmin semLateral={gestor || semLateral} departamento={gestor ? 'Gestor do sistema' : dep.nome} ocultarNome={gestor} perfilHref={gestor || semLateral ? '/meu-perfil' : null} inicio={areaInicialDasPermissoes(permissoes)} topoMenu="/admin/painel" itens={itens} nomeUsuario={nome} avisos={avisos} semBuscaMenu={!gestor} fotoUrl={await urlFotoPerfil(obterPool(), ctx.usuarioId).catch(() => null)}>{children}</EstruturaAdmin>;
}
