import type pg from 'pg';
import { registrar } from '../auditoria/registro';
import { exigir, type Contexto } from '../autorizacao/permissoes';
import { comOrganizacao } from '../nucleo/db';
import { ErroValidacao } from '../nucleo/erros';
import { COMPETENCIA } from './modelo';
import type { BoletoCompetencia } from './boleto';

/** Os valores do boleto são parte do financeiro: quem vê a contabilidade, vê. */

const numero = (v: unknown, campo: string): number => {
  const n = typeof v === 'string' ? Number(v) : (v as number);
  if (!Number.isFinite(n) || n < 0) throw new ErroValidacao(`${campo} inválido`);
  return Math.round(n * 100) / 100;
};

/** Boletos cadastrados, do mais antigo ao mais recente. Exige contabilidade.ver. */
export async function listarBoletos(pool: pg.Pool, ctx: Contexto): Promise<BoletoCompetencia[]> {
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'contabilidade.ver');
    const r = await c.query(
      `SELECT to_char(competencia, 'YYYY-MM') AS competencia, taxa, fundo_reserva,
              investimento, aporte, desconto_pontualidade
         FROM servicos.boleto_competencia
        ORDER BY competencia`,
    );
    return r.rows.map((l) => ({
      competencia: l.competencia as string,
      taxa: Number(l.taxa),
      fundoReserva: Number(l.fundo_reserva),
      investimento: Number(l.investimento),
      aporte: Number(l.aporte),
      descontoPontualidade: Number(l.desconto_pontualidade),
    }));
  });
}

/**
 * Grava o boleto de uma competência. Registrar de novo corrige o que estava lá:
 * o valor vem transcrito de um documento, e transcrição se erra.
 */
export async function registrarBoleto(
  pool: pg.Pool,
  ctx: Contexto,
  b: BoletoCompetencia & { observacao?: string },
): Promise<void> {
  if (!COMPETENCIA.test(b.competencia)) throw new ErroValidacao('Competência inválida (use AAAA-MM)');
  const taxa = numero(b.taxa, 'Taxa');
  if (taxa <= 0) throw new ErroValidacao('A taxa do boleto precisa ser maior que zero');
  const fundoReserva = numero(b.fundoReserva, 'Fundo de reserva');
  const investimento = numero(b.investimento, 'Investimento');
  const aporte = numero(b.aporte, 'Aporte');
  const desconto = numero(b.descontoPontualidade, 'Desconto de pontualidade');
  // O desconto não incide sobre o aporte, que pertence à obra aprovada.
  if (desconto > taxa + fundoReserva + investimento) {
    throw new ErroValidacao('O desconto não pode passar da soma de taxa, fundo de reserva e investimento');
  }

  await comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'boleto.registrar');
    await c.query(
      `INSERT INTO servicos.boleto_competencia
         (organizacao_id, competencia, taxa, fundo_reserva, investimento, aporte,
          desconto_pontualidade, observacao, registrado_por)
       VALUES (plataforma.contexto_organizacao(), $1::date, $2, $3, $4, $5, $6, $7, $8)
       ON CONFLICT (organizacao_id, competencia) DO UPDATE
         SET taxa = EXCLUDED.taxa,
             fundo_reserva = EXCLUDED.fundo_reserva,
             investimento = EXCLUDED.investimento,
             aporte = EXCLUDED.aporte,
             desconto_pontualidade = EXCLUDED.desconto_pontualidade,
             observacao = EXCLUDED.observacao,
             registrado_por = EXCLUDED.registrado_por,
             registrado_em = now()`,
      [`${b.competencia}-01`, taxa, fundoReserva, investimento, aporte, desconto, b.observacao ?? '', ctx.usuarioId],
    );
    await registrar(c, {
      organizacaoId: ctx.organizacaoId,
      usuarioId: ctx.usuarioId,
      acao: 'boleto_registrado',
      alvoTipo: 'boleto',
      alvoId: b.competencia,
      dados: { taxa, fundoReserva, investimento, aporte, desconto },
    });
  });
}
