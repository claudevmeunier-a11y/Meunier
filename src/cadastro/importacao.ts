import type pg from 'pg';
import { comOrganizacao } from '../nucleo/db';
import { ErroValidacao } from '../nucleo/erros';
import { exigir, type Contexto } from '../autorizacao/permissoes';
import { registrar } from '../auditoria/registro';
import { TIPOS_UNIDADE } from './servico';

export const LIMITE_LINHAS_IMPORTACAO = 2000;
export const LIMITE_BYTES_IMPORTACAO = 1_000_000;
const COLUNAS = ['identificador', 'tipo', 'agrupamento', 'numero', 'logradouro', 'complemento', 'empreendimento', 'situacao'] as const;

export type LinhaImportacao = {
  linha: number;
  dados: Record<(typeof COLUNAS)[number], string>;
  erros: string[];
  situacao: 'ok' | 'erro' | 'ja_existe';
};

/** Lê o CSV (separador ; ou ,), valida cada linha e marca duplicidades dentro do próprio arquivo. */
export function analisarCsv(texto: string): { linhas: LinhaImportacao[]; erroGeral?: string } {
  if (Buffer.byteLength(texto, 'utf8') > LIMITE_BYTES_IMPORTACAO) return { linhas: [], erroGeral: 'Arquivo acima de 1 MB' };
  const brutas = texto.replace(/^﻿/, '').split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (brutas.length < 2) return { linhas: [], erroGeral: 'O arquivo precisa de cabeçalho e pelo menos uma linha' };
  if (brutas.length - 1 > LIMITE_LINHAS_IMPORTACAO) return { linhas: [], erroGeral: `Máximo de ${LIMITE_LINHAS_IMPORTACAO} linhas por arquivo` };

  const separador = brutas[0].includes(';') ? ';' : ',';
  const cabecalho = brutas[0].split(separador).map((c) => c.trim().toLowerCase());
  const OPCIONAIS = ['agrupamento', 'numero', 'logradouro', 'complemento', 'empreendimento', 'situacao'];
  const faltando = COLUNAS.filter((c) => !cabecalho.includes(c) && !OPCIONAIS.includes(c));
  if (faltando.length) return { linhas: [], erroGeral: `Colunas obrigatórias ausentes: ${faltando.join(', ')}` };

  const vistos = new Map<string, number>();
  const linhas: LinhaImportacao[] = brutas.slice(1).map((bruta, i) => {
    const celulas = bruta.split(separador);
    const dados = Object.fromEntries(
      COLUNAS.map((c) => [c, (celulas[cabecalho.indexOf(c)] ?? '').trim()]),
    ) as LinhaImportacao['dados'];
    const erros: string[] = [];
    if (!dados.identificador) erros.push('identificador vazio');
    if (dados.identificador.length > 40) erros.push('identificador com mais de 40 caracteres');
    if (!(TIPOS_UNIDADE as readonly string[]).includes(dados.tipo)) erros.push(`tipo inválido (${dados.tipo || 'vazio'})`);
    const chave = dados.identificador.toUpperCase();
    if (chave && vistos.has(chave)) erros.push(`identificador repetido no arquivo (linha ${vistos.get(chave)})`);
    if (chave && !vistos.has(chave)) vistos.set(chave, i + 2);
    return { linha: i + 2, dados, erros, situacao: erros.length ? 'erro' : 'ok' };
  });
  return { linhas };
}

/** Confere com as unidades já cadastradas. Exige cadastro.gerenciar. */
export async function previaImportacao(pool: pg.Pool, ctx: Contexto, texto: string) {
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'cadastro.gerenciar');
    const analise = analisarCsv(texto);
    if (analise.erroGeral) return analise;
    const existentes = new Set(
      (await c.query('SELECT upper(identificador) AS id FROM cadastro.unidades WHERE organizacao_id = $1', [ctx.organizacaoId])).rows.map((r) => r.id),
    );
    for (const l of analise.linhas) {
      if (l.situacao === 'ok' && existentes.has(l.dados.identificador.toUpperCase())) {
        l.situacao = 'ja_existe';
        l.erros.push('já cadastrada (será ignorada)');
      }
    }
    return analise;
  });
}

/**
 * Importa somente as linhas válidas e novas. As demais são ignoradas e listadas no retorno.
 * Tudo ocorre em uma transação: ou importa o conjunto, ou nada.
 */
export async function confirmarImportacao(pool: pg.Pool, ctx: Contexto, texto: string): Promise<{ importadas: number; ignoradas: number }> {
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'cadastro.gerenciar');
    const analise = analisarCsv(texto);
    if (analise.erroGeral) throw new ErroValidacao(analise.erroGeral);
    const existentes = new Set(
      (await c.query('SELECT upper(identificador) AS id FROM cadastro.unidades WHERE organizacao_id = $1', [ctx.organizacaoId])).rows.map((r) => r.id),
    );
    const validas = analise.linhas.filter((l) => l.erros.length === 0 && !existentes.has(l.dados.identificador.toUpperCase()));
    for (const l of validas) {
      await c.query(
        `INSERT INTO cadastro.unidades (organizacao_id, identificador, tipo, agrupamento, numero, logradouro, complemento, empreendimento, situacao)
         VALUES ($1, $2, $3, NULLIF($4,''), NULLIF($5,''), NULLIF($6,''), NULLIF($7,''), NULLIF($8,''), NULLIF($9,''))`,
        [ctx.organizacaoId, l.dados.identificador, l.dados.tipo, l.dados.agrupamento, l.dados.numero, l.dados.logradouro, l.dados.complemento, l.dados.empreendimento, l.dados.situacao],
      );
    }
    await registrar(c, { organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId, acao: 'unidades_importadas', alvoTipo: 'unidade', dados: { importadas: validas.length, ignoradas: analise.linhas.length - validas.length } });
    return { importadas: validas.length, ignoradas: analise.linhas.length - validas.length };
  });
}
