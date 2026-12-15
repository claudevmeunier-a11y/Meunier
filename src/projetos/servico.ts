import type pg from 'pg';
import { comOrganizacao } from '../nucleo/db';
import { exigir, type Contexto } from '../autorizacao/permissoes';
import { registrar } from '../auditoria/registro';
import { ErroValidacao } from '../nucleo/erros';
import { cifrarBytes, decifrarBytes } from '../seguranca/cripto';
import { tipoDocumentoReal } from '../servicos/servico';

export const TIPOS_PROJETO = ['arquitetonico', 'estrutural', 'eletrico', 'hidraulico', 'outro'] as const;
export type TipoProjeto = (typeof TIPOS_PROJETO)[number];
export const LIMITE_BYTES_PROJETO = 20 * 1024 * 1024;

export type NovoProjeto = {
  nome: string;
  tipo: string;
  data: string; // AAAA-MM-DD
  responsavel: string;
  nomeArquivo: string;
  dados: Buffer;
};

export type ProjetoLista = {
  id: string;
  nome: string;
  tipo: TipoProjeto;
  data: string;
  responsavel: string;
  estado: 'ativo' | 'exclusao_pedida';
  motivoExclusao: string | null;
};

const DATA = /^\d{4}-\d{2}-\d{2}$/;

/** Cadastra um projeto em PDF (cifrado). Exige projetos.enviar. */
export async function cadastrarProjeto(pool: pg.Pool, ctx: Contexto, v: NovoProjeto): Promise<string> {
  const nome = v.nome.trim();
  const responsavel = v.responsavel.trim();
  if (!nome || nome.length > 200) throw new ErroValidacao('Informe o nome do projeto (até 200 caracteres)');
  if (!responsavel || responsavel.length > 200) throw new ErroValidacao('Informe o responsável (até 200 caracteres)');
  if (!(TIPOS_PROJETO as readonly string[]).includes(v.tipo)) throw new ErroValidacao('Tipo de projeto inválido');
  if (!DATA.test(v.data)) throw new ErroValidacao('Data inválida');
  if (v.dados.length === 0 || v.dados.length > LIMITE_BYTES_PROJETO) throw new ErroValidacao('Arquivo vazio ou acima de 20 MB');
  if (tipoDocumentoReal(v.dados) !== 'application/pdf') throw new ErroValidacao('Envie o projeto em PDF');

  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'projetos.enviar');
    const id = (
      await c.query(
        `INSERT INTO servicos.projetos_obras
           (organizacao_id, nome, tipo, data, responsavel, nome_arquivo, tamanho, dados, criado_por)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING id`,
        [ctx.organizacaoId, nome, v.tipo, v.data, responsavel,
          v.nomeArquivo.trim().slice(0, 200) || 'projeto.pdf', v.dados.length, cifrarBytes(v.dados), ctx.usuarioId],
      )
    ).rows[0].id as string;
    await registrar(c, { organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId, acao: 'projeto_cadastrado', alvoTipo: 'projeto', alvoId: id, dados: { tipo: v.tipo } });
    return id;
  });
}

/** Projetos ativos e os que têm exclusão pedida (aguardando a Diretoria). Exige projetos.ver. */
export async function listarProjetos(pool: pg.Pool, ctx: Contexto): Promise<ProjetoLista[]> {
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'projetos.ver');
    const r = await c.query(
      `SELECT id, nome, tipo, to_char(data, 'YYYY-MM-DD') AS data, responsavel, estado, motivo_exclusao
         FROM servicos.projetos_obras
        WHERE organizacao_id = $1 AND estado <> 'excluido'
        ORDER BY data DESC, nome`,
      [ctx.organizacaoId],
    );
    return r.rows.map((row) => ({
      id: row.id as string,
      nome: row.nome as string,
      tipo: row.tipo as TipoProjeto,
      data: row.data as string,
      responsavel: row.responsavel as string,
      estado: row.estado as 'ativo' | 'exclusao_pedida',
      motivoExclusao: (row.motivo_exclusao as string | null) ?? null,
    }));
  });
}

/** Setor de Obras pede a exclusão, com motivo. Exige projetos.pedir_exclusao. */
export async function pedirExclusaoProjeto(pool: pg.Pool, ctx: Contexto, id: string, motivo: string): Promise<void> {
  const texto = motivo.trim();
  if (!texto || texto.length > 500) throw new ErroValidacao('Informe o motivo do pedido (até 500 caracteres)');
  await comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'projetos.pedir_exclusao');
    const r = await c.query(
      `UPDATE servicos.projetos_obras
          SET estado = 'exclusao_pedida', motivo_exclusao = $3, exclusao_pedida_por = $4, exclusao_pedida_em = now()
        WHERE organizacao_id = $1 AND id = $2 AND estado = 'ativo'`,
      [ctx.organizacaoId, id, texto, ctx.usuarioId],
    );
    if (!r.rowCount) throw new ErroValidacao('Projeto não encontrado ou já com exclusão pedida');
    await registrar(c, { organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId, acao: 'projeto_exclusao_pedida', alvoTipo: 'projeto', alvoId: id, dados: {} });
  });
}

/**
 * Diretoria confirma a exclusão. O registro fica no histórico (estado 'excluido'),
 * sai da lista e não é apagado. Exige projetos.excluir.
 */
export async function confirmarExclusaoProjeto(pool: pg.Pool, ctx: Contexto, id: string): Promise<void> {
  await comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'projetos.excluir');
    const r = await c.query(
      `UPDATE servicos.projetos_obras
          SET estado = 'excluido', excluido_por = $3, excluido_em = now()
        WHERE organizacao_id = $1 AND id = $2 AND estado = 'exclusao_pedida'`,
      [ctx.organizacaoId, id, ctx.usuarioId],
    );
    if (!r.rowCount) throw new ErroValidacao('Não há pedido de exclusão para este projeto');
    await registrar(c, { organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId, acao: 'projeto_excluido', alvoTipo: 'projeto', alvoId: id, dados: {} });
  });
}

/** PDF de um projeto ainda na lista. Exige projetos.ver. */
export async function baixarProjeto(pool: pg.Pool, ctx: Contexto, id: string, modo: 'visualizar' | 'baixar' = 'baixar'): Promise<{ nome: string; dados: Buffer } | null> {
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'projetos.ver');
    const r = await c.query(
      `SELECT nome_arquivo, dados FROM servicos.projetos_obras WHERE organizacao_id = $1 AND id = $2 AND estado <> 'excluido'`,
      [ctx.organizacaoId, id],
    );
    if (!r.rowCount) return null;
    await registrar(c, { organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId, acao: modo === 'visualizar' ? 'projeto_arquivo_visualizado' : 'projeto_arquivo_baixado', alvoTipo: 'projeto', alvoId: id });
    return { nome: r.rows[0].nome_arquivo as string, dados: decifrarBytes(r.rows[0].dados as Buffer) };
  });
}
