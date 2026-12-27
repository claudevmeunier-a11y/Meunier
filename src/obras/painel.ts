/**
 * Tela inicial do Setor de Obras, no mesmo formato do Administrativo: calendário com as próximas
 * visitas e um bloco para cada tela que a conta pode abrir. Cada tela confere a permissão de novo.
 */
import type pg from 'pg';
import { agendaDoCentro, quandoEscrito, type AgendaDoMapa, type ModuloDoMapa, type NumeroDoModulo } from '../painel/mapa_gestao';
import { vigiarSetorObras, type AlertaObras } from '../projetos/vigia';
import type { ChaveIcone } from '../site/areas';
import type { Contexto } from '../autorizacao/permissoes';
import { somarDias } from '../painel/datas';
import { painelAgenda, type Local } from './agenda';
import { filaComunicadosSaida } from '../servicos/servico';

export const PERMISSOES_SETOR_OBRAS = ['obras.processos', 'obras.juridico', 'mudancas.obras', 'projetos.ver'] as const;

function bloco(id: string, nome: string, icone: ChaveIcone, href: string, resumo: string, numeros: NumeroDoModulo[] = []): ModuloDoMapa {
  return { id, nome, icone, href, resumo, numeros, estado: 'ativo' };
}

/** As próximas datas de visita, uma linha por dia; as vencidas vêm juntas na primeira. */
export function visitasDoCalendario(locais: Pick<Local, 'proximaEm'>[], hoje: string) {
  const porDia = new Map<string, number>();
  let vencidas = 0;
  for (const l of locais) {
    if (l.proximaEm < hoje) vencidas++;
    else porDia.set(l.proximaEm, (porDia.get(l.proximaEm) ?? 0) + 1);
  }
  const linhas = [...porDia].sort(([a], [b]) => a.localeCompare(b))
    .map(([data, n]) => ({ data, quando: quandoEscrito(data, hoje), titulo: n === 1 ? '1 vistoria' : `${n} vistorias` }));
  if (vencidas) linhas.unshift({ data: somarDias(hoje, -1), quando: 'atraso', titulo: vencidas === 1 ? '1 vistoria vencida' : `${vencidas} vistorias vencidas` });
  return { linhas, vencidas };
}

export async function painelSetorObras(pool: pg.Pool, ctx: Contexto, hoje: string, permissoes: ReadonlySet<string>) {
  const locais = permissoes.has('obras.processos') ? (await painelAgenda(pool, ctx)).locais : [];
  const alertas: AlertaObras[] = permissoes.has('projetos.ver') ? await vigiarSetorObras(pool, ctx, hoje) : [];
  const { linhas, vencidas } = visitasDoCalendario(locais, hoje);
  const centro = await agendaDoCentro(pool, ctx, hoje, permissoes);
  const agenda: AgendaDoMapa = {
    ...centro,
    proximos: [...linhas, ...centro.proximos].sort((a, b) => a.data.localeCompare(b.data)).slice(0, 4),
  };

  const pedem = (filtro: (a: AlertaObras) => boolean): NumeroDoModulo[] => [{ rotulo: 'Pedem atenção', valor: alertas.filter(filtro).length }];
  const modulos: ModuloDoMapa[] = [];
  if (permissoes.has('obras.processos')) {
    const fimDaSemana = somarDias(hoje, 6);
    modulos.push(
      bloco('vistorias', 'Agenda de vistorias', 'calendario', '/admin/projetos/agenda', '', [
        { rotulo: 'Vencidas', valor: vencidas },
        { rotulo: 'Nos 7 dias', valor: locais.filter((l) => l.proximaEm >= hoje && l.proximaEm <= fimDaSemana).length },
        { rotulo: 'Casas', valor: locais.length },
      ]),
      bloco('fiscalizacao', 'Fiscalização de obras', 'escudo', '/admin/projetos/fiscalizacao', '', pedem((a) => a.tipo === 'fiscalizacao')),
    );
  }
  if (permissoes.has('obras.processos') || permissoes.has('obras.juridico')) {
    modulos.push(bloco('processos', 'Processos de obra', 'doc', '/admin/projetos/processos', '',
      pedem((a) => a.href?.startsWith('/admin/projetos/processos') ?? false)));
  }
  if (permissoes.has('servicos.decidir')) {
    modulos.push(bloco('saidas', 'Aviso de saída', 'saida', '/admin/servicos#saidas', '',
      [{ rotulo: 'A validar', valor: (await filaComunicadosSaida(pool, ctx)).length }]));
  }
  if (permissoes.has('mudancas.obras')) {
    modulos.push(bloco('mudancas', 'Autorização de mudança', 'pacote', '/admin/servicos#mudancas', '', pedem((a) => a.tipo.startsWith('mudanca_'))));
  }
  if (permissoes.has('projetos.ver')) {
    modulos.push(bloco('projetos', 'Projetos', 'doc', '/admin/projetos/cadastro', 'Projetos cadastrados e seus arquivos.'));
  }
  // A vistoria vencida já aparece no calendário e no bloco: não repetir casa por casa.
  return { agenda, modulos, alertas: alertas.filter((a) => a.tipo !== 'vistoria_vencida') };
}
