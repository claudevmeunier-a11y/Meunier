import type pg from 'pg';
import { comOrganizacao } from '../nucleo/db';
import { exigir, type Contexto } from '../autorizacao/permissoes';
import { registrar } from '../auditoria/registro';
import { lerDrivvo, type ArquivoDrivvo, type LancamentoImportado } from './drivvo';
import { ErroValidacao } from '../nucleo/erros';
import { novosLancamentos } from './conferencia';
import type { Lancamento } from './painel';

export type VeiculoFrota = { id: string; nome: string; modelo: string; placa: string; medidor: 'km' | 'h' };

export async function listarFrota(pool: pg.Pool, ctx: Contexto): Promise<VeiculoFrota[]> {
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'frota.ver');
    return (await c.query<VeiculoFrota>('SELECT id, nome, modelo, placa, medidor FROM frota.veiculos ORDER BY nome')).rows;
  });
}

export async function lancamentosDoVeiculo(pool: pg.Pool, ctx: Contexto, veiculoId: string): Promise<Lancamento[]> {
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'frota.ver');
    const r = await c.query(
      `SELECT tipo, data::text, medicao, valor, parcelas, primeira_parcela::text AS primeira
         FROM frota.lancamentos WHERE veiculo_id = $1`,
      [veiculoId],
    );
    return r.rows.map((l) => ({
      tipo: l.tipo, data: l.data, medicao: Number(l.medicao), valor: Number(l.valor), parcelas: l.parcelas, primeiraParcela: l.primeira,
    }));
  });
}

type ResultadoImportacao = { id: string; nome: string; total: number; novos: number; preservados: number };

/** O bloqueio da linha do veículo serializa reimportações concorrentes. Nenhum lançamento é apagado. */
async function importarArquivo(c: pg.PoolClient, ctx: Contexto, a: ArquivoDrivvo, medidor: string): Promise<ResultadoImportacao> {
  if (!a.lancamentos.length) throw new ErroValidacao(`${a.nome}: nenhum lançamento reconhecido. Exporte o histórico completo.`);
  // Cria o veículo sem alterar seus dados caso ele já exista. A próxima consulta bloqueia a linha.
  await c.query(
    `INSERT INTO frota.veiculos (organizacao_id, nome, modelo, placa, medidor) VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (organizacao_id, nome) DO NOTHING`,
    [ctx.organizacaoId, a.nome, a.modelo, a.placa, medidor],
  );
  const { id, placa, medidor: atual } = (await c.query<VeiculoFrota>(
    'SELECT id, placa, medidor FROM frota.veiculos WHERE organizacao_id = $1 AND nome = $2 FOR UPDATE',
    [ctx.organizacaoId, a.nome],
  )).rows[0];
  if (atual !== medidor) throw new ErroValidacao(`${a.nome}: o medidor cadastrado é ${atual}. Selecione o medidor correto; o histórico não foi alterado.`);
  if (placa && a.placa && placa !== a.placa) throw new ErroValidacao(`${a.nome}: a placa diverge do cadastro. Confira o veículo antes de importar.`);
  // O nome é a chave existente da frota. Não crie outro veículo com a mesma placa após uma renomeação.
  if (a.placa && (await c.query(
    'SELECT 1 FROM frota.veiculos WHERE organizacao_id = $1 AND placa = $2 AND id <> $3',
    [ctx.organizacaoId, a.placa, id],
  )).rowCount) throw new ErroValidacao(`${a.nome}: a placa pertence a outro veículo cadastrado. Confira o nome no Drivvo.`);
  const existentes = (await c.query<Omit<LancamentoImportado, 'medicao' | 'valor'> & { medicao: string; valor: string }>(
    `SELECT tipo, data::text, medicao, valor, parcelas, primeira_parcela::text AS "primeiraParcela", descricao
       FROM frota.lancamentos WHERE organizacao_id = $1 AND veiculo_id = $2 AND origem = 'drivvo'`,
    [ctx.organizacaoId, id],
  )).rows.map((l) => ({ ...l, medicao: Number(l.medicao), valor: Number(l.valor) }));
  const novos = novosLancamentos(existentes, a.lancamentos, a.nome);
  await c.query(`UPDATE frota.veiculos SET modelo = COALESCE(NULLIF($3, ''), modelo), placa = COALESCE(NULLIF($4, ''), placa)
    WHERE organizacao_id = $1 AND id = $2`, [ctx.organizacaoId, id, a.modelo, a.placa]);
  for (const l of novos) {
    await c.query(
      `INSERT INTO frota.lancamentos (organizacao_id, veiculo_id, tipo, data, medicao, valor, parcelas, primeira_parcela, descricao, origem)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'drivvo')`,
      [ctx.organizacaoId, id, l.tipo, l.data, l.medicao, l.valor, l.parcelas, l.primeiraParcela, l.descricao],
    );
  }
  await registrar(c, { organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId, acao: 'frota_importada', alvoTipo: 'veiculo_frota', alvoId: id, dados: { registros: a.lancamentos.length, novos: novos.length, preservados: existentes.length } });
  return { id, nome: a.nome, total: a.lancamentos.length, novos: novos.length, preservados: existentes.length };
}

/** Todos os arquivos do lote são verificados na mesma transação; qualquer erro desfaz o lote inteiro. */
export async function importarLoteDrivvo(pool: pg.Pool, ctx: Contexto, textos: string[], medidor: string): Promise<ResultadoImportacao[]> {
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'frota.gerenciar');
    if (medidor !== 'km' && medidor !== 'h') throw new ErroValidacao('Selecione o medidor correto: quilômetros ou horas.');
    if (!textos.length) throw new ErroValidacao('Escolha ao menos um CSV do Drivvo.');
    const arquivos = textos.map(lerDrivvo).sort((a, b) => a.nome < b.nome ? -1 : a.nome > b.nome ? 1 : 0);
    if (new Set(arquivos.map((a) => a.nome)).size !== arquivos.length) throw new ErroValidacao('Envie apenas um histórico completo por veículo em cada lote.');
    // Serializa o lote por organização, inclusive quando dois nomes apontam para a mesma placa nova.
    await c.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 0))', [`frota:${ctx.organizacaoId}`]);
    const feitos: ResultadoImportacao[] = [];
    for (const a of arquivos) feitos.push(await importarArquivo(c, ctx, a, medidor));
    return feitos;
  });
}

export async function importarDrivvo(pool: pg.Pool, ctx: Contexto, texto: string, medidor: string): Promise<ResultadoImportacao> {
  return (await importarLoteDrivvo(pool, ctx, [texto], medidor))[0];
}
