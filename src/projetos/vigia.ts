import type pg from 'pg';
import { comOrganizacao } from '../nucleo/db';
import { exigir, permissoesEfetivas, type Contexto } from '../autorizacao/permissoes';
import { somarDias } from '../servicos/food_truck_janela';

export const DIAS_URGENCIA = 7;

export type TipoAlertaObras = 'mudanca_vencida' | 'mudanca_proxima' | 'mudanca_aguardando' | 'exclusao_pedida';
export type AlertaObras = { tipo: TipoAlertaObras; texto: string; href: string | null };

const ORDEM: TipoAlertaObras[] = ['mudanca_vencida', 'mudanca_proxima', 'mudanca_aguardando', 'exclusao_pedida'];
const dataBr = (d: string) => d.split('-').reverse().join('/');

/**
 * Vigia do Setor de Obras: aponta mudanças paradas no setor e exclusões de projeto aguardando a Diretoria.
 * Somente leitura. Exige projetos.ver; as mudanças só aparecem para quem tem mudancas.obras.
 */
export async function vigiarSetorObras(pool: pg.Pool, ctx: Contexto, hoje: string): Promise<AlertaObras[]> {
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'projetos.ver');
    const alertas: AlertaObras[] = [];

    if ((await permissoesEfetivas(c, ctx)).has('mudancas.obras')) {
      const limite = somarDias(hoje, DIAS_URGENCIA);
      const mudancas = (await c.query(
        `SELECT id, protocolo, unidade_identificador, to_char(data_prevista,'YYYY-MM-DD') AS data
           FROM servicos.autorizacoes_mudanca
          WHERE organizacao_id = $1 AND estado = 'aberta' AND setor_atual = 'obras'
          ORDER BY data_prevista, protocolo`, [ctx.organizacaoId])).rows;
      for (const m of mudancas) {
        const [tipo, aviso]: [TipoAlertaObras, string] = m.data < hoje ? ['mudanca_vencida', 'data já passou']
          : m.data <= limite ? ['mudanca_proxima', 'data próxima']
          : ['mudanca_aguardando', 'aguardando aprovação'];
        alertas.push({ tipo, texto: `Mudança ${m.protocolo} (${m.unidade_identificador}) em ${dataBr(m.data)}: ${aviso}.`, href: `/admin/servicos/mudanca/${m.id}` });
      }
    }

    const exclusoes = (await c.query(
      `SELECT nome FROM servicos.projetos_obras WHERE organizacao_id = $1 AND estado = 'exclusao_pedida' ORDER BY exclusao_pedida_em, nome`,
      [ctx.organizacaoId])).rows;
    for (const p of exclusoes) alertas.push({ tipo: 'exclusao_pedida', texto: `Projeto "${p.nome}": exclusão aguardando a Diretoria.`, href: null });

    // A ordenação é estável: dentro do mesmo tipo, mantém a ordem por data.
    return alertas.sort((a, b) => ORDEM.indexOf(a.tipo) - ORDEM.indexOf(b.tipo));
  });
}
