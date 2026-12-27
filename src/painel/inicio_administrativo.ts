import { DEPARTAMENTOS, MENU_ADMINISTRATIVO_LIBERADO, navegacaoPermitida } from './departamentos';
import { estruturaDoPainelAdministrativo } from './mapa_gestao';

/** O Início é uma superfície operacional, não outro mapa da Diretoria. */
export function modulosDoInicio(permissoes: ReadonlySet<string>) {
  const permitidos = navegacaoPermitida(DEPARTAMENTOS.administracao!, permissoes)
    .filter((i) => MENU_ADMINISTRATIVO_LIBERADO.includes(i.id))
    // A Central exige gerenciar, mesmo quando a configuração conhece a permissão de documentos.
    .filter((i) => i.id !== 'food_trucks' || permissoes.has('food_truck.gerenciar'));
  const caminhos = new Set(permitidos.map((i) => i.href));
  const mapa = estruturaDoPainelAdministrativo(permissoes);
  const modulos = mapa.filter((m) => m.estado === 'ativo' && m.href && m.href !== '/admin/painel' && caminhos.has(m.href));
  // O mapa agrega rotinas no setor Administrativo; não apontar de volta para o próprio Início.
  const adicionais = permitidos.filter((i) => i.href !== '/admin/painel' && !modulos.some((m) => m.href === i.href));
  return {
    ativos: [
      ...modulos.map((m) => ({ id: m.id, rotulo: m.nome, href: m.href!, icone: m.icone })),
      ...adicionais.map(({ id, rotulo, href, icone }) => ({ id, rotulo, href, icone })),
    ],
    previstos: mapa.filter((m) => m.estado !== 'ativo').map(({ id, nome, estado }) => ({ id, nome, estado })),
  };
}
