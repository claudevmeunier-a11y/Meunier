import { randomBytes } from 'node:crypto';
import type pg from 'pg';
import { comOrganizacao } from '../nucleo/db';
import { exigir, type Contexto } from '../autorizacao/permissoes';
import { registrar } from '../auditoria/registro';
import { ErroAutorizacao, ErroValidacao } from '../nucleo/erros';
import { cifrarBytes, decifrarBytes } from '../seguranca/cripto';
import { tipoDocumentoReal } from '../servicos/servico';

export const TIPOS_OCORRENCIA = ['reclamacao', 'sugestao', 'elogio', 'manutencao'] as const;
export type TipoOcorrencia = (typeof TIPOS_OCORRENCIA)[number];
export const CATEGORIAS_OCORRENCIA = ['iluminacao', 'agua_esgoto', 'barulho', 'areas_comuns', 'limpeza', 'seguranca', 'outros'] as const;
export type CategoriaOcorrencia = (typeof CATEGORIAS_OCORRENCIA)[number];
export const LIMITE_BYTES_ANEXO = 10 * 1024 * 1024;

export type NovaOcorrencia = {
  tipo: string;
  categoria: string;
  titulo: string;
  descricao: string;
  anexo?: { nome: string; dados: Buffer };
};

export type OcorrenciaLista = {
  id: string;
  protocolo: string;
  tipo: TipoOcorrencia;
  categoria: CategoriaOcorrencia;
  titulo: string;
  descricao: string;
  estado: 'recebido' | 'em_analise' | 'respondido';
  resposta: string | null;
  criadoEm: string;
  anexoNome: string | null;
  autor?: string;
};

function gerarProtocolo(): string {
  const data = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const sufixo = randomBytes(4).toString('hex').toUpperCase().slice(0, 6);
  return `OC-${data}-${sufixo}`;
}

/** Responsável por alguma unidade ativa (marcado pela administração no cadastro). */
export async function ehResponsavelDeUnidade(pool: pg.Pool, ctx: Contexto): Promise<boolean> {
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    const r = await c.query(
      'SELECT 1 FROM cadastro.vinculos WHERE organizacao_id = $1 AND usuario_id = $2 AND responsavel AND fim IS NULL LIMIT 1',
      [ctx.organizacaoId, ctx.usuarioId],
    );
    return Boolean(r.rowCount);
  });
}

/** Registra uma reclamação, sugestão, elogio ou solicitação de manutenção. Exige portal.acessar e ser responsável pela unidade. */
export async function registrarOcorrencia(pool: pg.Pool, ctx: Contexto, v: NovaOcorrencia): Promise<{ id: string; protocolo: string }> {
  if (!(TIPOS_OCORRENCIA as readonly string[]).includes(v.tipo)) throw new ErroValidacao('Tipo inválido');
  if (!(CATEGORIAS_OCORRENCIA as readonly string[]).includes(v.categoria)) throw new ErroValidacao('Assunto inválido');
  const titulo = v.titulo.trim();
  const descricao = v.descricao.trim();
  if (!titulo || titulo.length > 200) throw new ErroValidacao('Informe o título (até 200 caracteres)');
  if (!descricao || descricao.length > 3000) throw new ErroValidacao('Descreva o assunto (até 3000 caracteres)');
  let anexoTipo: string | null = null;
  if (v.anexo) {
    if (v.anexo.dados.length === 0 || v.anexo.dados.length > LIMITE_BYTES_ANEXO) throw new ErroValidacao('Anexo vazio ou acima de 10 MB');
    anexoTipo = tipoDocumentoReal(v.anexo.dados);
    if (!anexoTipo) throw new ErroValidacao('Anexo em formato não aceito. Use PDF, JPEG, PNG ou WebP');
  }

  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'portal.acessar');
    const resp = await c.query(
      'SELECT 1 FROM cadastro.vinculos WHERE organizacao_id = $1 AND usuario_id = $2 AND responsavel AND fim IS NULL LIMIT 1',
      [ctx.organizacaoId, ctx.usuarioId],
    );
    if (!resp.rowCount) throw new ErroAutorizacao('Só o responsável da unidade pode abrir reclamações, sugestões ou pedidos de serviço');
    let protocolo = gerarProtocolo();
    for (let tentativa = 0; tentativa < 3; tentativa++) {
      const existe = (await c.query('SELECT 1 FROM servicos.ocorrencias WHERE organizacao_id = $1 AND protocolo = $2', [ctx.organizacaoId, protocolo])).rowCount;
      if (!existe) break;
      protocolo = gerarProtocolo();
    }
    const r = await c.query(
      `INSERT INTO servicos.ocorrencias
         (organizacao_id, protocolo, tipo, categoria, titulo, descricao,
          anexo_nome, anexo_tipo, anexo_tamanho, anexo_dados, criado_por)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11) RETURNING id`,
      [ctx.organizacaoId, protocolo, v.tipo, v.categoria, titulo, descricao,
        v.anexo ? (v.anexo.nome.trim().slice(0, 200) || 'anexo') : null,
        anexoTipo, v.anexo ? v.anexo.dados.length : null,
        v.anexo ? cifrarBytes(v.anexo.dados) : null, ctx.usuarioId],
    );
    const id = r.rows[0].id as string;
    await registrar(c, { organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId, acao: 'ocorrencia_registrada', alvoTipo: 'ocorrencia', alvoId: id, dados: { tipo: v.tipo, categoria: v.categoria } });
    return { id, protocolo };
  });
}

const SELECT_LISTA = `SELECT o.id, o.protocolo, o.tipo, o.categoria, o.titulo, o.descricao, o.estado, o.resposta,
  to_char(o.criado_em, 'YYYY-MM-DD') AS criado_em, o.anexo_nome, u.nome AS autor
  FROM servicos.ocorrencias o LEFT JOIN identidade.usuarios u ON u.id = o.criado_por`;

function linha(row: Record<string, unknown>, comAutor: boolean): OcorrenciaLista {
  return {
    id: row.id as string,
    protocolo: row.protocolo as string,
    tipo: row.tipo as TipoOcorrencia,
    categoria: row.categoria as CategoriaOcorrencia,
    titulo: row.titulo as string,
    descricao: row.descricao as string,
    estado: row.estado as OcorrenciaLista['estado'],
    resposta: (row.resposta as string | null) ?? null,
    criadoEm: row.criado_em as string,
    anexoNome: (row.anexo_nome as string | null) ?? null,
    ...(comAutor ? { autor: (row.autor as string | null) ?? '' } : {}),
  };
}

/** Pedidos do próprio morador, do mais recente. Exige portal.acessar. */
export async function meusPedidos(pool: pg.Pool, ctx: Contexto): Promise<OcorrenciaLista[]> {
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'portal.acessar');
    const r = await c.query(`${SELECT_LISTA} WHERE o.organizacao_id = $1 AND o.criado_por = $2 ORDER BY o.criado_em DESC, o.protocolo`, [ctx.organizacaoId, ctx.usuarioId]);
    return r.rows.map((row) => linha(row, false));
  });
}

/** Contagem por tipo, para o painel do portal (sem dados pessoais). Exige portal.acessar. */
export async function contagemOcorrencias(pool: pg.Pool, ctx: Contexto): Promise<Record<TipoOcorrencia, number>> {
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'portal.acessar');
    const r = await c.query('SELECT tipo, count(*)::int AS n FROM servicos.ocorrencias WHERE organizacao_id = $1 GROUP BY tipo', [ctx.organizacaoId]);
    const total: Record<TipoOcorrencia, number> = { reclamacao: 0, sugestao: 0, elogio: 0, manutencao: 0 };
    for (const row of r.rows) total[row.tipo as TipoOcorrencia] = row.n as number;
    return total;
  });
}

/** Fila da administração, com todos os pedidos. Exige ocorrencias.administrar. */
export async function filaOcorrencias(pool: pg.Pool, ctx: Contexto): Promise<OcorrenciaLista[]> {
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'ocorrencias.administrar');
    const r = await c.query(`${SELECT_LISTA} WHERE o.organizacao_id = $1 ORDER BY o.estado = 'respondido', o.criado_em, o.protocolo`, [ctx.organizacaoId]);
    return r.rows.map((row) => linha(row, true));
  });
}

/** Uma ocorrência para a administração. Exige ocorrencias.administrar. */
export async function detalheOcorrencia(pool: pg.Pool, ctx: Contexto, id: string): Promise<OcorrenciaLista | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'ocorrencias.administrar');
    const r = await c.query(`${SELECT_LISTA} WHERE o.organizacao_id = $1 AND o.id = $2`, [ctx.organizacaoId, id]);
    return r.rows[0] ? linha(r.rows[0], true) : null;
  });
}

/** Responde um pedido. Exige ocorrencias.administrar. */
export async function responderOcorrencia(pool: pg.Pool, ctx: Contexto, id: string, resposta: string): Promise<void> {
  const texto = resposta.trim();
  if (!texto || texto.length > 3000) throw new ErroValidacao('Escreva a resposta (até 3000 caracteres)');
  await comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'ocorrencias.administrar');
    const r = await c.query(
      `UPDATE servicos.ocorrencias
          SET estado = 'respondido', resposta = $3, respondido_por = $4, respondido_em = now()
        WHERE organizacao_id = $1 AND id = $2`,
      [ctx.organizacaoId, id, texto, ctx.usuarioId],
    );
    if (!r.rowCount) throw new ErroValidacao('Pedido não encontrado');
    await registrar(c, { organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId, acao: 'ocorrencia_respondida', alvoTipo: 'ocorrencia', alvoId: id, dados: {} });
  });
}

/** Anexo do pedido: o próprio morador ou quem administra. */
export async function baixarAnexoOcorrencia(pool: pg.Pool, ctx: Contexto, id: string): Promise<{ nome: string; tipo: string; dados: Buffer } | null> {
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    const r = await c.query(
      'SELECT anexo_nome, anexo_tipo, anexo_dados, criado_por FROM servicos.ocorrencias WHERE organizacao_id = $1 AND id = $2',
      [ctx.organizacaoId, id],
    );
    if (!r.rowCount || !r.rows[0].anexo_dados) return null;
    const dono = r.rows[0].criado_por === ctx.usuarioId;
    if (!dono) await exigir(c, ctx, 'ocorrencias.administrar');
    return { nome: r.rows[0].anexo_nome as string, tipo: r.rows[0].anexo_tipo as string, dados: decifrarBytes(r.rows[0].anexo_dados as Buffer) };
  });
}

export const ROTULOS_TIPO: Record<TipoOcorrencia, string> = {
  reclamacao: 'Reclamação', sugestao: 'Sugestão', elogio: 'Elogio', manutencao: 'Solicitação de manutenção',
};
export const ROTULOS_CATEGORIA: Record<CategoriaOcorrencia, string> = {
  iluminacao: 'Iluminação', agua_esgoto: 'Água e esgoto', barulho: 'Barulho', areas_comuns: 'Áreas comuns',
  limpeza: 'Limpeza', seguranca: 'Segurança', outros: 'Outros',
};

export type LinhaMensal = { mes: string } & Record<TipoOcorrencia, number>;

/** Contagem mensal por tipo, dos últimos 12 meses (sem dados pessoais). Exige portal.acessar. */
export async function contagemMensalOcorrencias(pool: pg.Pool, ctx: Contexto): Promise<LinhaMensal[]> {
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'portal.acessar');
    const r = await c.query(
      `SELECT to_char(date_trunc('month', criado_em), 'YYYY-MM') AS mes, tipo, count(*)::int AS n
         FROM servicos.ocorrencias
        WHERE organizacao_id = $1 AND criado_em >= date_trunc('month', now()) - interval '11 months'
        GROUP BY 1, 2 ORDER BY 1`,
      [ctx.organizacaoId],
    );
    const meses = new Map<string, LinhaMensal>();
    for (let i = 11; i >= 0; i--) {
      const d = new Date();
      d.setDate(1);
      d.setMonth(d.getMonth() - i);
      const mes = d.toISOString().slice(0, 7);
      meses.set(mes, { mes, reclamacao: 0, sugestao: 0, elogio: 0, manutencao: 0 });
    }
    for (const row of r.rows) {
      const linha = meses.get(row.mes as string);
      if (linha) linha[row.tipo as TipoOcorrencia] = row.n as number;
    }
    return [...meses.values()];
  });
}

export type LinhaDetalhada = { mes: string; tipo: TipoOcorrencia; categoria: CategoriaOcorrencia; n: number };

/** Contagem por mês, tipo e assunto (12 meses), para o painel interativo. Sem dados pessoais. Exige portal.acessar. */
export async function contagemDetalhadaOcorrencias(pool: pg.Pool, ctx: Contexto): Promise<LinhaDetalhada[]> {
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'portal.acessar');
    const r = await c.query(
      `SELECT to_char(date_trunc('month', criado_em), 'YYYY-MM') AS mes, tipo, categoria, count(*)::int AS n
         FROM servicos.ocorrencias
        WHERE organizacao_id = $1 AND criado_em >= date_trunc('month', now()) - interval '11 months'
        GROUP BY 1, 2, 3 ORDER BY 1`,
      [ctx.organizacaoId],
    );
    return r.rows.map((row) => ({
      mes: row.mes as string,
      tipo: row.tipo as TipoOcorrencia,
      categoria: row.categoria as CategoriaOcorrencia,
      n: row.n as number,
    }));
  });
}
