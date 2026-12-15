import type pg from 'pg';
import { comOrganizacao } from '../nucleo/db';
import { exigir, type Contexto } from '../autorizacao/permissoes';
import { registrar } from '../auditoria/registro';
import { ErroValidacao } from '../nucleo/erros';
import { cifrarBytes, decifrarBytes } from '../seguranca/cripto';
import { tipoDocumentoReal } from '../servicos/servico';

/** Alertas de vencimento, em dias antes do vencimento. */
export const ALERTAS_DIAS = [60, 30] as const;
export const LIMITE_BYTES_CONTRATO = 20 * 1024 * 1024;

export type NovoContrato = {
  parte: string;
  objeto: string;
  setor: string;
  inicio: string; // AAAA-MM-DD
  vencimento: string; // AAAA-MM-DD
  nomeArquivo: string;
  dados: Buffer;
};

export type ContratoVigente = {
  id: string;
  parte: string;
  objeto: string;
  setor: string;
  inicio: string;
  vencimento: string;
  diasParaVencer: number;
  alerta: number | null;
};

const DATA = /^\d{4}-\d{2}-\d{2}$/;

/** Cadastra um contrato com o arquivo digitalizado (somente PDF, cifrado). Exige contratos.gerenciar. */
export async function cadastrarContrato(pool: pg.Pool, ctx: Contexto, v: NovoContrato): Promise<string> {
  const parte = v.parte.trim();
  const objeto = v.objeto.trim();
  const setor = v.setor.trim();
  if (!parte || parte.length > 200) throw new ErroValidacao('Informe a parte do contrato (até 200 caracteres)');
  if (!objeto || objeto.length > 500) throw new ErroValidacao('Informe o objeto do contrato (até 500 caracteres)');
  if (!setor || setor.length > 100) throw new ErroValidacao('Informe o setor responsável (até 100 caracteres)');
  if (!DATA.test(v.inicio) || !DATA.test(v.vencimento)) throw new ErroValidacao('Datas inválidas');
  if (v.vencimento < v.inicio) throw new ErroValidacao('O vencimento não pode ser anterior ao início');
  if (v.dados.length === 0 || v.dados.length > LIMITE_BYTES_CONTRATO) throw new ErroValidacao('Arquivo vazio ou acima de 20 MB');
  if (tipoDocumentoReal(v.dados) !== 'application/pdf') throw new ErroValidacao('Envie o contrato em PDF');

  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'contratos.gerenciar');
    const id = (
      await c.query(
        `INSERT INTO servicos.contratos
           (organizacao_id, parte, objeto, setor, inicio, vencimento, nome_arquivo, tamanho, dados, criado_por)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) RETURNING id`,
        [ctx.organizacaoId, parte, objeto, setor, v.inicio, v.vencimento,
          v.nomeArquivo.trim().slice(0, 200) || 'contrato.pdf', v.dados.length, cifrarBytes(v.dados), ctx.usuarioId],
      )
    ).rows[0].id as string;
    await registrar(c, { organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId, acao: 'contrato_cadastrado', alvoTipo: 'contrato', alvoId: id, dados: { setor } });
    return id;
  });
}

/**
 * Contratos vigentes (não encerrados e ainda não vencidos), em ordem de vencimento.
 * Marca o alerta mais próximo quando faltam 60 ou 30 dias. Exige contratos.ver.
 */
export async function listarContratosVigentes(pool: pg.Pool, ctx: Contexto): Promise<ContratoVigente[]> {
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'contratos.ver');
    const r = await c.query(
      `SELECT id, parte, objeto, setor, to_char(inicio, 'YYYY-MM-DD') AS inicio,
              to_char(vencimento, 'YYYY-MM-DD') AS vencimento,
              (vencimento - (now() AT TIME ZONE 'America/Sao_Paulo')::date) AS dias
         FROM servicos.contratos
        WHERE organizacao_id = $1 AND NOT encerrado AND vencimento >= (now() AT TIME ZONE 'America/Sao_Paulo')::date
        ORDER BY vencimento, parte`,
      [ctx.organizacaoId],
    );
    return r.rows.map((row) => {
      const dias = Number(row.dias);
      const alerta = ALERTAS_DIAS.filter((d) => dias <= d).pop() ?? null;
      return {
        id: row.id as string,
        parte: row.parte as string,
        objeto: row.objeto as string,
        setor: row.setor as string,
        inicio: row.inicio as string,
        vencimento: row.vencimento as string,
        diasParaVencer: dias,
        alerta,
      };
    });
  });
}

/** Baixa o PDF de um contrato. Exige contratos.ver. */
export async function baixarContrato(pool: pg.Pool, ctx: Contexto, id: string, modo: 'visualizar' | 'baixar' = 'baixar'): Promise<{ nome: string; dados: Buffer } | null> {
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'contratos.ver');
    const r = await c.query('SELECT nome_arquivo, dados FROM servicos.contratos WHERE organizacao_id = $1 AND id = $2', [ctx.organizacaoId, id]);
    if (!r.rowCount) return null;
    await registrar(c, { organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId, acao: modo === 'visualizar' ? 'contrato_arquivo_visualizado' : 'contrato_arquivo_baixado', alvoTipo: 'contrato', alvoId: id });
    return { nome: r.rows[0].nome_arquivo as string, dados: decifrarBytes(r.rows[0].dados as Buffer) };
  });
}
