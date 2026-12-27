import { randomBytes } from 'node:crypto';
import type pg from 'pg';
import { comOrganizacao } from '../nucleo/db';
import { exigir, permissoesEfetivas, type Contexto } from '../autorizacao/permissoes';
import { registrar } from '../auditoria/registro';
import { ErroAutorizacao, ErroValidacao } from '../nucleo/erros';
import { cifrarBytes, decifrarBytes } from '../seguranca/cripto';
import { tipoDocumentoReal } from '../servicos/servico';

export const LIMITE_BYTES_DOCUMENTO_OBRA = 10 * 1024 * 1024;
export const TIPOS_DOCUMENTO_OBRA = { projeto: 'Projeto', art_rrt: 'ART ou RRT', outro: 'Outro documento' } as const;
export type TipoDocumentoObra = keyof typeof TIPOS_DOCUMENTO_OBRA;

export const ETAPAS_OBRA = {
  conferencia: 'Em conferência no Setor de Obras',
  pendencia: 'Aguardando o morador',
  juridico: 'Em parecer do Jurídico',
  aprovado: 'Projeto aprovado',
  recusado: 'Projeto recusado',
  execucao: 'Obra em execução',
  concluido: 'Obra concluída',
} as const;
export type EtapaObra = keyof typeof ETAPAS_OBRA;

type Papel = 'obras.processos' | 'obras.juridico' | 'obras.solicitar';
/** Cada ação: quem pode, de qual etapa sai, para qual vai e se exige texto. */
export const ACOES_OBRA = {
  pedir_complemento: { rotulo: 'Pedir correção ou documento', papel: 'obras.processos', de: 'conferencia', para: 'pendencia', exigeTexto: true },
  enviar_juridico: { rotulo: 'Encaminhar ao Jurídico', papel: 'obras.processos', de: 'conferencia', para: 'juridico', exigeTexto: true },
  aprovar: { rotulo: 'Registrar aprovação da Comissão de Obras', papel: 'obras.processos', de: 'conferencia', para: 'aprovado', exigeTexto: false },
  recusar: { rotulo: 'Registrar recusa da Comissão de Obras', papel: 'obras.processos', de: 'conferencia', para: 'recusado', exigeTexto: true },
  parecer: { rotulo: 'Enviar parecer', papel: 'obras.juridico', de: 'juridico', para: 'conferencia', exigeTexto: true },
  responder: { rotulo: 'Devolver para conferência', papel: 'obras.solicitar', de: 'pendencia', para: 'conferencia', exigeTexto: true },
  iniciar: { rotulo: 'Registrar início da obra', papel: 'obras.processos', de: 'aprovado', para: 'execucao', exigeTexto: false },
  vistoria: { rotulo: 'Registrar vistoria', papel: 'obras.processos', de: 'execucao', para: 'execucao', exigeTexto: true },
  concluir: { rotulo: 'Concluir obra', papel: 'obras.processos', de: 'execucao', para: 'concluido', exigeTexto: true },
} as const satisfies Record<string, { rotulo: string; papel: Papel; de: EtapaObra; para: EtapaObra; exigeTexto: boolean }>;
export type AcaoObra = keyof typeof ACOES_OBRA;

export type ArquivoObra = { tipo: string; nome: string; dados: Buffer };
export type ProcessoObra = {
  id: string; protocolo: string; unidade: string; titulo: string; descricao: string;
  etapa: EtapaObra; criadoEm: string; diasNaEtapa: number; temArt: boolean;
};
export type DetalheProcessoObra = ProcessoObra & {
  documentos: { id: string; tipo: TipoDocumentoObra; nome: string; enviadoEm: string }[];
  historico: { acao: string; etapa: EtapaObra; mensagem: string | null; autor: string; quando: string }[];
};

const UUID = /^[0-9a-f-]{36}$/i;

function validarArquivo(a: ArquivoObra): string {
  if (!(a.tipo in TIPOS_DOCUMENTO_OBRA)) throw new ErroValidacao('Tipo de documento inválido');
  if (a.dados.length === 0 || a.dados.length > LIMITE_BYTES_DOCUMENTO_OBRA) throw new ErroValidacao('Arquivo vazio ou acima de 10 MB');
  const mime = tipoDocumentoReal(a.dados);
  if (!mime) throw new ErroValidacao('Formato não aceito. Use PDF, JPEG, PNG ou WebP');
  return mime;
}

const inserirDocumento = (c: pg.PoolClient, ctx: Contexto, processoId: string, a: ArquivoObra, mime: string) => c.query(
  `INSERT INTO servicos.processos_obra_documentos (organizacao_id, processo_id, tipo, nome_arquivo, tipo_arquivo, tamanho, dados, enviado_por)
   VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
  [ctx.organizacaoId, processoId, a.tipo, a.nome.trim().slice(0, 200) || 'documento', mime, a.dados.length, cifrarBytes(a.dados), ctx.usuarioId]);

const anotar = (c: pg.PoolClient, ctx: Contexto, processoId: string, acao: string, etapa: EtapaObra, mensagem: string | null) => c.query(
  `INSERT INTO servicos.processos_obra_historico (organizacao_id, processo_id, acao, etapa, mensagem, usuario_id) VALUES ($1, $2, $3, $4, $5, $6)`,
  [ctx.organizacaoId, processoId, acao, etapa, mensagem, ctx.usuarioId]);

/** O morador abre o processo da própria casa, com o projeto anexado. Exige obras.solicitar e vínculo ativo. */
export async function abrirProcessoObra(
  pool: pg.Pool, ctx: Contexto, v: { unidadeId: string; titulo: string; descricao: string; arquivos: ArquivoObra[] },
): Promise<{ id: string; protocolo: string }> {
  const titulo = v.titulo.trim();
  const descricao = v.descricao.trim();
  if (!titulo || titulo.length > 200) throw new ErroValidacao('Informe o nome da obra (até 200 caracteres)');
  if (!descricao || descricao.length > 3000) throw new ErroValidacao('Descreva a obra (até 3000 caracteres)');
  if (!UUID.test(v.unidadeId)) throw new ErroValidacao('Escolha a casa');
  if (!v.arquivos.some((a) => a.tipo === 'projeto')) throw new ErroValidacao('Anexe o projeto');
  const tipos = v.arquivos.map(validarArquivo);

  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'obras.solicitar');
    const unidade = (await c.query(
      `SELECT u.identificador FROM cadastro.vinculos v JOIN cadastro.unidades u ON u.organizacao_id = v.organizacao_id AND u.id = v.unidade_id
        WHERE v.organizacao_id = $1 AND v.usuario_id = $2 AND v.unidade_id = $3 AND v.fim IS NULL LIMIT 1`,
      [ctx.organizacaoId, ctx.usuarioId, v.unidadeId])).rows[0];
    if (!unidade) throw new ErroAutorizacao('Você só pode abrir processo para a sua própria casa');
    const protocolo = `OB-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${randomBytes(3).toString('hex').toUpperCase()}`;
    const id = (await c.query(
      `INSERT INTO servicos.processos_obra (organizacao_id, protocolo, unidade_id, unidade_identificador, titulo, descricao, criado_por)
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
      [ctx.organizacaoId, protocolo, v.unidadeId, unidade.identificador, titulo, descricao, ctx.usuarioId])).rows[0].id as string;
    for (const [i, a] of v.arquivos.entries()) await inserirDocumento(c, ctx, id, a, tipos[i]!);
    await anotar(c, ctx, id, 'Processo aberto', 'conferencia', null);
    await registrar(c, { organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId, acao: 'processo_obra_aberto', alvoTipo: 'processo_obra', alvoId: id });
    return { id, protocolo };
  });
}

/**
 * Recorte do que a conta enxerga: Obras vê todos; o Jurídico, os que foram encaminhados a ele;
 * o morador, só os que abriu. `$1` é a organização e `$2` o usuário.
 */
async function recorte(c: pg.PoolClient, ctx: Contexto, visao: 'morador' | 'setores'): Promise<string> {
  const p = await permissoesEfetivas(c, ctx);
  if (visao === 'morador') {
    if (!p.has('obras.solicitar')) throw new ErroAutorizacao('Sem permissão para os processos de obra');
    return 'p.criado_por = $2';
  }
  if (p.has('obras.processos')) return '$2::uuid IS NOT NULL';
  if (p.has('obras.juridico')) return 'p.passou_juridico AND $2::uuid IS NOT NULL';
  throw new ErroAutorizacao('Sem permissão para os processos de obra');
}

const COLUNAS = `p.id, p.protocolo, p.unidade_identificador AS unidade, p.titulo, p.descricao, p.etapa,
  to_char(p.criado_em AT TIME ZONE 'America/Sao_Paulo', 'DD/MM/YYYY') AS "criadoEm",
  floor(extract(epoch FROM now() - p.atualizado_em) / 86400)::int AS "diasNaEtapa",
  EXISTS (SELECT 1 FROM servicos.processos_obra_documentos d WHERE d.organizacao_id = p.organizacao_id AND d.processo_id = p.id AND d.tipo = 'art_rrt') AS "temArt"`;

export async function listarProcessosObra(pool: pg.Pool, ctx: Contexto, visao: 'morador' | 'setores'): Promise<ProcessoObra[]> {
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    const filtro = await recorte(c, ctx, visao);
    return (await c.query(
      `SELECT ${COLUNAS} FROM servicos.processos_obra p WHERE p.organizacao_id = $1 AND ${filtro}
        ORDER BY p.etapa IN ('concluido','recusado'), p.atualizado_em, p.protocolo`,
      [ctx.organizacaoId, ctx.usuarioId])).rows as ProcessoObra[];
  });
}

export async function detalheProcessoObra(pool: pg.Pool, ctx: Contexto, id: string, visao: 'morador' | 'setores'): Promise<DetalheProcessoObra | null> {
  if (!UUID.test(id)) return null;
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    const filtro = await recorte(c, ctx, visao);
    const p = (await c.query(`SELECT ${COLUNAS} FROM servicos.processos_obra p WHERE p.organizacao_id = $1 AND ${filtro} AND p.id = $3`,
      [ctx.organizacaoId, ctx.usuarioId, id])).rows[0] as ProcessoObra | undefined;
    if (!p) return null;
    const documentos = (await c.query(
      `SELECT id, tipo, nome_arquivo AS nome, to_char(enviado_em AT TIME ZONE 'America/Sao_Paulo', 'DD/MM/YYYY') AS "enviadoEm"
         FROM servicos.processos_obra_documentos WHERE organizacao_id = $1 AND processo_id = $2 ORDER BY enviado_em, nome_arquivo`,
      [ctx.organizacaoId, id])).rows;
    // O morador não vê o nome de quem analisou, só o que foi registrado.
    const historico = (await c.query(
      `SELECT h.acao, h.etapa, h.mensagem, CASE WHEN $3 THEN coalesce(u.nome, '') ELSE '' END AS autor,
              to_char(h.criado_em AT TIME ZONE 'America/Sao_Paulo', 'DD/MM/YYYY HH24:MI') AS quando
         FROM servicos.processos_obra_historico h LEFT JOIN identidade.usuarios u ON u.id = h.usuario_id
        WHERE h.organizacao_id = $1 AND h.processo_id = $2 ORDER BY h.id`,
      [ctx.organizacaoId, id, visao === 'setores'])).rows;
    return { ...p, documentos, historico };
  });
}

/** Avança o processo. A permissão e a etapa de origem vêm de ACOES_OBRA e são conferidas aqui. */
export async function agirNoProcessoObra(pool: pg.Pool, ctx: Contexto, id: string, acao: string, mensagem: string): Promise<void> {
  if (!Object.hasOwn(ACOES_OBRA, acao)) throw new ErroValidacao('Ação inválida');
  const regra = ACOES_OBRA[acao as AcaoObra];
  const texto = mensagem.trim();
  if (regra.exigeTexto && !texto) throw new ErroValidacao('Escreva a mensagem');
  if (texto.length > 3000) throw new ErroValidacao('Mensagem acima de 3000 caracteres');
  if (!UUID.test(id)) throw new ErroValidacao('Processo não encontrado');

  await comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, regra.papel);
    const r = await c.query(
      `UPDATE servicos.processos_obra SET etapa = $4, atualizado_em = now(), passou_juridico = passou_juridico OR $4 = 'juridico'
        WHERE organizacao_id = $1 AND id = $2 AND etapa = $3 AND ($5::uuid IS NULL OR criado_por = $5)`,
      [ctx.organizacaoId, id, regra.de, regra.para, regra.papel === 'obras.solicitar' ? ctx.usuarioId : null]);
    if (!r.rowCount) throw new ErroValidacao('Esta ação não cabe na etapa atual do processo');
    await anotar(c, ctx, id, regra.rotulo, regra.para, texto || null);
    await registrar(c, { organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId, acao: `processo_obra_${acao}`, alvoTipo: 'processo_obra', alvoId: id });
  });
}

/** O morador junta documento enquanto o processo está aberto. */
export async function anexarDocumentoObra(pool: pg.Pool, ctx: Contexto, processoId: string, arquivo: ArquivoObra): Promise<void> {
  const mime = validarArquivo(arquivo);
  if (!UUID.test(processoId)) throw new ErroValidacao('Processo não encontrado');
  await comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'obras.solicitar');
    const p = (await c.query(
      `SELECT etapa FROM servicos.processos_obra WHERE organizacao_id = $1 AND id = $2 AND criado_por = $3
          AND etapa NOT IN ('recusado','concluido') FOR UPDATE`,
      [ctx.organizacaoId, processoId, ctx.usuarioId])).rows[0];
    if (!p) throw new ErroValidacao('Processo não encontrado ou já encerrado');
    await inserirDocumento(c, ctx, processoId, arquivo, mime);
    await anotar(c, ctx, processoId, `Documento anexado: ${TIPOS_DOCUMENTO_OBRA[arquivo.tipo as TipoDocumentoObra]}`, p.etapa, null);
    await registrar(c, { organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId, acao: 'processo_obra_documento_anexado', alvoTipo: 'processo_obra', alvoId: processoId });
  });
}

export async function baixarDocumentoObra(pool: pg.Pool, ctx: Contexto, documentoId: string, visao: 'morador' | 'setores'): Promise<{ nome: string; tipo: string; dados: Buffer } | null> {
  if (!UUID.test(documentoId)) return null;
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    const filtro = await recorte(c, ctx, visao);
    const d = (await c.query(
      `SELECT d.nome_arquivo, d.tipo_arquivo, d.dados FROM servicos.processos_obra_documentos d
         JOIN servicos.processos_obra p ON p.organizacao_id = d.organizacao_id AND p.id = d.processo_id
        WHERE d.organizacao_id = $1 AND ${filtro} AND d.id = $3`,
      [ctx.organizacaoId, ctx.usuarioId, documentoId])).rows[0];
    if (!d) return null;
    await registrar(c, { organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId, acao: 'processo_obra_documento_aberto', alvoTipo: 'processo_obra_documento', alvoId: documentoId });
    return { nome: d.nome_arquivo as string, tipo: d.tipo_arquivo as string, dados: decifrarBytes(d.dados as Buffer) };
  });
}
