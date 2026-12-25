import type { ReactNode } from 'react';
import type { Contexto } from '@/src/autorizacao/permissoes';
import { nomeDeBoasVindasDaConta } from '@/src/identidade/nomes';
import { obterPool } from '@/src/nucleo/pool';
import { lerFicha } from '@/src/servicos/food_truck_ficha';
import { urlFotoPerfil } from '@/src/identidade/foto_perfil';
import { EstruturaAdmin, type ItemMenuAdmin } from './admin/estrutura-admin';
import { LayoutAdmin } from './admin/layout-admin';
import { itensDoMenu, type ChaveIcone } from './areas';
import { atalhosDaConta } from './atalhos_portal';
import { BuscaPortal } from './busca-portal';

/** Itens das áreas de serviço (Food Truck e Restaurante), logo abaixo da área no menu lateral. */
const SUBITENS: Record<string, ItemMenuAdmin[]> = {
  '/portal/food-truck': [
    { id: 'ft-agendar', rotulo: 'Agendamento', href: '/portal/food-truck/agendar', icone: 'calendario' },
    { id: 'ft-historico', rotulo: 'Histórico de visitas', href: '/portal/food-truck/historico', icone: 'relogio' },
  ],
  '/portal/restaurante': [
    { id: 'rest-novo', rotulo: 'Novo evento', href: '/portal/restaurante/novo', icone: 'calendario' },
    { id: 'rest-historico', rotulo: 'Histórico', href: '/portal/restaurante/historico', icone: 'relogio' },
    { id: 'rest-ficha', rotulo: 'Minha ficha', href: '/portal/restaurante/ficha', icone: 'doc' },
  ],
};

/** Menu do fornecedor na ordem aprovada, com ficha e saída na lateral. */
const MENU_FOOD_TRUCK: ItemMenuAdmin[] = [
  { id: 'ft-visao', rotulo: 'Controle', href: '/portal/food-truck', icone: 'grafico' },
  { id: 'ft-agendar', rotulo: 'Agendamento', href: '/portal/food-truck/agendar', icone: 'calendario' },
  { id: 'ft-historico', rotulo: 'Histórico de visitas', href: '/portal/food-truck/historico', icone: 'relogio' },
  { id: 'ft-avaliacoes', rotulo: 'Minhas avaliações', href: '/portal/food-truck/avaliacoes', icone: 'estrela' },
  { id: 'ft-regras', rotulo: 'Regras de uso', href: '/portal/food-truck/regras', icone: 'livro' },
  { id: 'ft-perfil', rotulo: 'Meu perfil', href: '/portal/food-truck/ficha', icone: 'pessoas' },
];

/**
 * Portal com a mesma estrutura do Painel administrativo. O Gestor do sistema mantém o menu dele.
 * O menu é só navegação: cada página continua conferindo a permissão no servidor.
 */
export async function LayoutPortal({ ctx, permissoes, termo, children }: { ctx: Contexto; permissoes: ReadonlySet<string>; termo?: string; children: ReactNode }) {
  if (permissoes.has('sistema.configurar')) return <LayoutAdmin ctx={ctx}>{children}</LayoutAdmin>;
  // Login administrativo: em qualquer tela logada (Meu perfil, portal…) o menu lateral é o mesmo do Início da administração.
  if (itensDoMenu(permissoes).some((a) => a.grupo === 'Administração')) return <LayoutAdmin ctx={ctx}>{children}</LayoutAdmin>;
  // Conta de Food Truck (sem portal do morador): menu só com a área dela.
  if (!permissoes.has('portal.acessar') && permissoes.has('food_truck.agendar')) {
    // No cabeçalho, o nome do Food Truck (da ficha); sem ficha ainda, o nome da pessoa.
    const fichaFt = await lerFicha(obterPool(), ctx.organizacaoId, ctx.usuarioId).catch(() => null);
    const nomeFt = fichaFt?.nome || await nomeDeBoasVindasDaConta(obterPool(), ctx.usuarioId);
    return (
      <EstruturaAdmin fotoUrl={await urlFotoPerfil(obterPool(), ctx.usuarioId).catch(() => null)} departamento="Food Truck" rotuloMenu="Menu do Food Truck" menuFornecedor semBuscaMenu inicio="/portal/food-truck" itens={MENU_FOOD_TRUCK} nomeUsuario={nomeFt ?? ''} busca={null}>
        {children}
      </EstruturaAdmin>
    );
  }
  const [atalhos, nome] = await Promise.all([atalhosDaConta(obterPool(), permissoes), nomeDeBoasVindasDaConta(obterPool(), ctx.usuarioId)]);
  const itens: ItemMenuAdmin[] = [
    { id: 'inicio', rotulo: 'Início', href: '/portal', icone: 'casa' },
    // "Minha unidade" sempre na segunda posição, logo após o Início.
    ...[...atalhos].sort((a, b) => Number(b.href === '/portal/unidade') - Number(a.href === '/portal/unidade')).flatMap((a) => [
      { id: a.href, rotulo: a.titulo, href: a.href, icone: a.icone as ChaveIcone },
      ...(SUBITENS[a.href] ?? []),
    ]),
    { id: 'meu-perfil', rotulo: 'Meu perfil', href: '/meu-perfil', icone: 'pessoa' },
    // Aplicativo externo do ranking de tênis do Golden Park (abre em nova aba).
    ...(permissoes.has('portal.acessar') ? [{ id: 'ranking-tenis', rotulo: 'Ranking do tênis', href: 'https://ranking-de-tenis-golden-park.web.app/login', icone: 'tenis' as ChaveIcone }] : []),
  ];
  // Por enquanto (dez/2026), o menu do morador mostra só: Início, Biblioteca, Prestação de contas, Meu perfil, Minha unidade e Ranking do tênis.
  const MENU_MORADOR = new Set(['inicio', '/portal/documentos', '/portal/financeiro', 'meu-perfil', '/portal/unidade', 'ranking-tenis']);
  const ehMorador = !atalhos.some((a) => a.grupo === 'Administração');
  const menu = ehMorador ? itens.filter((i) => MENU_MORADOR.has(i.id)) : itens;
  return (
    <EstruturaAdmin semBuscaMenu={ehMorador} semTituloMenu={ehMorador} perfilHref={null} fotoUrl={await urlFotoPerfil(obterPool(), ctx.usuarioId).catch(() => null)} departamento={atalhos.some((a) => a.grupo === 'Administração') ? 'Administrativo' : 'Portal do morador'} rotuloMenu="Menu do portal" inicio="/portal" itens={menu} nomeUsuario={nome ?? ''} busca={<BuscaPortal termo={termo} />}>
      {children}
    </EstruturaAdmin>
  );
}
