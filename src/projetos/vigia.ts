import type pg from 'pg';
import { comOrganizacao } from '../nucleo/db';
import { exigir, permissoesEfetivas, type Contexto } from '../autorizacao/permissoes';
import { somarDias } from '../servicos/food_truck_janela';
import { somarDiasUteis } from '../obras/calendario';

export const DIAS_URGENCIA = 7;

export type TipoAlertaObras = 'mudanca_vencida' | 'mudanca_proxima' | 'mudanca_aguardando' | 'processo_conferencia' | 'processo_juridico' | 'fiscalizacao' | 'vistoria_vencida' | 'exclusao_pedida';
export type AlertaObras = { tipo: TipoAlertaObras; texto: string; href: string | null };

const ORDEM: TipoAlertaObras[] = ['mudanca_vencida', 'mudanca_proxima', 'mudanca_aguardando', 'processo_conferencia', 'processo_juridico', 'fiscalizacao', 'vistoria_vencida', 'exclusao_pedida'];
const dataBr = (d: string) => d.split('-').reverse().join('/');

/**
 * Vigia do Setor de Obras: aponta mudanças paradas no setor e exclusões de projeto aguardando a Diretoria.
 * Somente leitura. Exige projetos.ver; as mudanças só aparecem para quem tem mudancas.obras.
 */
export async function vigiarSetorObras(pool: pg.Pool, ctx: Contexto, hoje: string): Promise<AlertaObras[]> {
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'projetos.ver');
    const alertas: AlertaObras[] = [];

    const permissoes = await permissoesEfetivas(c, ctx);
    if (permissoes.has('obras.processos')) {
      const processos = (await c.query(
        `SELECT id, protocolo, unidade_identificador, etapa, floor(extract(epoch FROM now() - atualizado_em) / 86400)::int AS dias
           FROM servicos.processos_obra WHERE organizacao_id = $1 AND etapa IN ('conferencia','juridico') ORDER BY atualizado_em`,
        [ctx.organizacaoId])).rows;
      for (const p of processos) {
        // O que está com o Jurídico só vira pendência depois de parado além do prazo de atenção.
        if (p.etapa === 'juridico' && p.dias < DIAS_URGENCIA) continue;
        const onde = p.etapa === 'juridico' ? 'no Jurídico' : 'aguardando conferência';
        alertas.push({ tipo: p.etapa === 'juridico' ? 'processo_juridico' : 'processo_conferencia',
          texto: `Obra ${p.protocolo} (${p.unidade_identificador}): ${onde} há ${p.dias} dia(s).`, href: `/admin/projetos/processos/${p.id}` });
      }
    }

    if (permissoes.has('obras.processos')) {
      const casos = (await c.query(
        `SELECT id, unidade_identificador AS unidade, codigo, etapa, revisita_em::text AS revisita, emitida_em::text AS emitida,
                recebida_em::text AS recebida, prazo_fim::text AS prazo
           FROM servicos.fiscalizacoes WHERE organizacao_id = $1 AND setor = 'obras' AND etapa IN ('orientacao','notificada','multada') ORDER BY criado_em`,
        [ctx.organizacaoId])).rows;
      for (const f of casos) {
        const aviso = f.etapa === 'orientacao' ? (f.revisita <= hoje ? 'fazer a nova vistoria' : null)
          : f.etapa === 'multada' && somarDias(f.emitida, 10) <= hoje ? '10 dias desde a multa: se não sanado, cabe nova multa'
          : !f.recebida ? (somarDiasUteis(f.emitida, 4) <= hoje ? 'sem recebimento: enviar pelos Correios com AR' : null)
          : f.etapa === 'notificada' && f.prazo < hoje ? 'prazo vencido: vistoriar e levar à multa' : null;
        if (aviso) alertas.push({ tipo: 'fiscalizacao', texto: `${f.unidade} · ${f.codigo}: ${aviso}.`, href: `/admin/projetos/fiscalizacao/${f.id}` });
      }
    }

    if (permissoes.has('obras.processos')) {
      const visitas = (await c.query(
        `SELECT unidade_identificador AS unidade, proxima_em::text AS data FROM servicos.vistorias_locais
          WHERE organizacao_id = $1 AND ativo AND proxima_em < $2 ORDER BY proxima_em, unidade_identificador`,
        [ctx.organizacaoId, hoje])).rows;
      for (const v of visitas) alertas.push({ tipo: 'vistoria_vencida', texto: `${v.unidade}: visita de ${dataBr(v.data)} não registrada.`, href: '/admin/projetos/agenda' });
    }

    if (permissoes.has('mudancas.obras')) {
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
