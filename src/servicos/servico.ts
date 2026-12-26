import { horarioDeMudanca } from '../obras/calendario';
import { randomBytes, randomInt } from 'node:crypto';
import { hojeEmSaoPaulo } from '../cadastro/aniversarios';
import type pg from 'pg';
import { comOrganizacao } from '../nucleo/db';
import { ErroValidacao } from '../nucleo/erros';
import { exigir, type Contexto } from '../autorizacao/permissoes';
import { registrar } from '../auditoria/registro';
import { cifrar, cifrarBytes, decifrarBytes, hashToken } from '../seguranca/cripto';
import { validarCpf } from '../cadastro/ficha';
import { gerarPdfTexto } from './pdf';
import { pendenciasPreRequisitos } from './pre_requisitos';

export const novoProtocolo = (prefixo: string) => {
  const ano = new Date().getFullYear();
  return `${prefixo}-${ano}-${randomBytes(3).toString('hex').toUpperCase()}`;
};

const hoje = () => hojeEmSaoPaulo();

/** Morador registra comunicado de saída de um vínculo próprio ativo. Exige portal.acessar. */
export async function registrarComunicadoSaida(
  pool: pg.Pool,
  ctx: Contexto,
  d: { vinculoId: string; dataSaida: string },
): Promise<string> {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d.dataSaida)) throw new ErroValidacao('Data de saída inválida');
  if (d.dataSaida < hoje()) throw new ErroValidacao('A data de saída não pode ser no passado');
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'portal.acessar');
    const v = (
      await c.query(
        'SELECT id FROM cadastro.vinculos WHERE organizacao_id = $1 AND id = $2 AND usuario_id = $3 AND fim IS NULL',
        [ctx.organizacaoId, d.vinculoId, ctx.usuarioId],
      )
    ).rows[0];
    if (!v) throw new ErroValidacao('Vínculo não encontrado ou não é seu');
    const protocolo = novoProtocolo('SAI');
    const id = (
      await c.query(
        `INSERT INTO servicos.comunicados_saida (organizacao_id, protocolo, usuario_id, vinculo_id, data_saida, estado)
         VALUES ($1, $2, $3, $4, $5, 'aguardando_validacao') RETURNING id`,
        [ctx.organizacaoId, protocolo, ctx.usuarioId, d.vinculoId, d.dataSaida],
      )
    ).rows[0].id;
    await registrar(c, { organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId, acao: 'comunicado_saida_registrado', alvoTipo: 'comunicado_saida', alvoId: id });
    return protocolo;
  });
}

/** Pedidos de saída da própria pessoa. */
export async function meusComunicadosSaida(pool: pg.Pool, ctx: Contexto) {
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'portal.acessar');
    const r = await c.query(
      'SELECT protocolo, data_saida::text AS data_saida, estado, motivo_recusa FROM servicos.comunicados_saida WHERE organizacao_id = $1 AND usuario_id = $2 ORDER BY criado_em DESC',
      [ctx.organizacaoId, ctx.usuarioId],
    );
    return r.rows as { protocolo: string; data_saida: string; estado: string; motivo_recusa: string | null }[];
  });
}

/** Fila de comunicados de saída. Exige servicos.decidir. */
export async function filaComunicadosSaida(pool: pg.Pool, ctx: Contexto) {
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'servicos.decidir');
    const r = await c.query(
      `SELECT s.id, s.protocolo, s.data_saida::text AS data_saida, s.estado, v.tipo AS vinculo_tipo, u.identificador
         FROM servicos.comunicados_saida s
         JOIN cadastro.vinculos v ON v.organizacao_id = s.organizacao_id AND v.id = s.vinculo_id
         JOIN cadastro.unidades u ON u.organizacao_id = v.organizacao_id AND u.id = v.unidade_id
        WHERE s.organizacao_id = $1 AND s.estado = 'aguardando_validacao'
        ORDER BY s.criado_em`,
      [ctx.organizacaoId],
    );
    return r.rows as { id: string; protocolo: string; data_saida: string; estado: string; vinculo_tipo: string; identificador: string }[];
  });
}

/**
 * Valida ou recusa um comunicado de saída. Ao validar, encerra o vínculo de ocupação
 * (morador ou locatário) na data de saída. Vínculo de proprietário nunca é encerrado aqui.
 */
export async function decidirComunicadoSaida(
  pool: pg.Pool,
  ctx: Contexto,
  id: string,
  decisao: 'validado' | 'recusado',
  motivo?: string,
): Promise<void> {
  if (decisao === 'recusado' && !motivo?.trim()) throw new ErroValidacao('Informe o motivo da recusa');
  await comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'servicos.decidir');
    const s = (
      await c.query(
        `SELECT s.vinculo_id, s.data_saida, v.tipo FROM servicos.comunicados_saida s
           JOIN cadastro.vinculos v ON v.organizacao_id = s.organizacao_id AND v.id = s.vinculo_id
          WHERE s.organizacao_id = $1 AND s.id = $2 AND s.estado = 'aguardando_validacao'`,
        [ctx.organizacaoId, id],
      )
    ).rows[0];
    if (!s) throw new ErroValidacao('Pedido não está aguardando validação');
    await c.query(
      `UPDATE servicos.comunicados_saida SET estado = $3, decidido_por = $4, decidido_em = now(), motivo_recusa = $5
        WHERE organizacao_id = $1 AND id = $2`,
      [ctx.organizacaoId, id, decisao, ctx.usuarioId, decisao === 'recusado' ? motivo!.trim() : null],
    );
    if (decisao === 'validado' && s.tipo !== 'proprietario') {
      await c.query(
        'UPDATE cadastro.vinculos SET fim = $3 WHERE organizacao_id = $1 AND id = $2 AND fim IS NULL',
        [ctx.organizacaoId, s.vinculo_id, s.data_saida],
      );
    }
    await registrar(c, { organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId, acao: `comunicado_saida_${decisao}`, alvoTipo: 'comunicado_saida', alvoId: id });
  });
}

export type CondicaoMudanca = 'proprietario' | 'inquilino' | 'morador';
export type PedidoMudanca = { nome: string; email: string; telefone?: string; unidade: string; dataPrevista: string; cpf: string; condicao: CondicaoMudanca };

const MINUTOS_CODIGO = 15;
const MAX_TENTATIVAS_CODIGO = 5;
const codigoHash = (protocolo: string, codigo: string) => hashToken(`${protocolo}:${codigo}`);

/**
 * Pedido de autorização de mudança. Não exige login e nunca é aprovado automaticamente.
 * Com `abertoPor`, o pedido é registrado pela administração em nome do solicitante (exige servicos.decidir);
 * as validações e a confirmação do e-mail pelo solicitante são as mesmas.
 */
export async function solicitarAutorizacaoMudanca(
  pool: pg.Pool,
  organizacaoId: string,
  p: PedidoMudanca,
  enviarCodigo: (email: string, codigo: string) => Promise<void>,
  abertoPor?: string,
): Promise<string> {
  const nome = p.nome?.trim() ?? '';
  const email = p.email?.trim().toLowerCase() ?? '';
  const unidade = p.unidade?.trim() ?? '';
  if (nome.length < 2 || nome.length > 120) throw new ErroValidacao('Informe o nome completo');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) throw new ErroValidacao('E-mail inválido');
  if (!unidade || unidade.length > 40) throw new ErroValidacao('Informe a unidade (identificador)');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(p.dataPrevista)) throw new ErroValidacao('Data prevista inválida');
  if (!horarioDeMudanca(p.dataPrevista)) throw new ErroValidacao('Não há mudança em sábado, domingo ou feriado. Escolha um dia útil');
  const cpf = validarCpf(p.cpf ?? '');
  if (!cpf) throw new ErroValidacao('CPF inválido');
  if (p.condicao !== 'proprietario' && p.condicao !== 'inquilino' && p.condicao !== 'morador') throw new ErroValidacao('Informe se você é morador, proprietário ou inquilino');
  const protocolo = novoProtocolo('MUD');
  const codigo = String(randomInt(0, 1_000_000)).padStart(6, '0');
  return comOrganizacao(pool, organizacaoId, async (c) => {
    if (abertoPor) await exigir(c, { organizacaoId, usuarioId: abertoPor }, 'servicos.decidir');
    const saida = (
      await c.query(
        `SELECT EXISTS (
           SELECT 1 FROM servicos.comunicados_saida s
             JOIN cadastro.vinculos v ON v.organizacao_id = s.organizacao_id AND v.id = s.vinculo_id
             JOIN cadastro.unidades u ON u.organizacao_id = v.organizacao_id AND u.id = v.unidade_id
            WHERE s.organizacao_id = $1 AND s.estado = 'validado' AND upper(u.identificador) = upper($2)
         ) AS ok`,
        [organizacaoId, unidade],
      )
    ).rows[0].ok;
    await c.query(
      `INSERT INTO servicos.autorizacoes_mudanca (organizacao_id, protocolo, nome, email, telefone, unidade_identificador, data_prevista, estado, saida_anterior_validada,
         cpf_cifrado, cpf_final, email_codigo_hash, email_codigo_expira_em, condicao, origem, aberto_por)
       VALUES ($1, $2, $3, $4, $5, $6, $7, 'aberta', $8, $9, $10, $11, now() + make_interval(mins => $12), $13, $14, $15)`,
      [organizacaoId, protocolo, nome, email, p.telefone?.trim() || null, unidade, p.dataPrevista, saida, cifrar(cpf), cpf.slice(-2), codigoHash(protocolo, codigo), MINUTOS_CODIGO, p.condicao,
        abertoPor ? 'administracao' : 'portal', abertoPor ?? null],
    );
    // Se o envio falhar, o pedido inteiro é desfeito (transação).
    await enviarCodigo(email, codigo);
    await registrar(c, { organizacaoId, usuarioId: abertoPor ?? null, acao: 'autorizacao_mudanca_solicitada', alvoTipo: 'autorizacao_mudanca', alvoId: protocolo, dados: { origem: abertoPor ? 'administracao' : 'portal' } });
    return protocolo;
  });
}

/** Fila de autorizações de mudança. Exige servicos.decidir. */
export async function filaAutorizacoesMudanca(pool: pg.Pool, ctx: Contexto) {
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'servicos.decidir');
    const r = await c.query(
      `SELECT id, protocolo, nome, email, unidade_identificador, data_prevista::text AS data_prevista, estado, criado_em,
              cpf_final, email_verificado_em IS NOT NULL AS email_verificado, contato_confirmado_em IS NOT NULL AS contato_confirmado
         FROM servicos.autorizacoes_mudanca WHERE organizacao_id = $1 ORDER BY criado_em DESC`,
      [ctx.organizacaoId],
    );
    return r.rows as {
      id: string; protocolo: string; nome: string; email: string; unidade_identificador: string; data_prevista: string; estado: string;
      cpf_final: string | null; email_verificado: boolean; contato_confirmado: boolean;
    }[];
  });
}

/** Decide uma autorização de mudança e emite o PDF da decisão (cópia imutável). Exige servicos.decidir. */
export async function decidirAutorizacaoMudanca(
  pool: pg.Pool,
  ctx: Contexto,
  id: string,
  decisao: 'aprovada' | 'recusada',
  motivo?: string,
): Promise<void> {
  if (decisao === 'recusada' && !motivo?.trim()) throw new ErroValidacao('Informe o motivo da recusa');
  await comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    // Aprovação é do Setor de Obras (digital, no lugar do carimbo). Recusa pode ser da administração.
    await exigir(c, ctx, decisao === 'aprovada' ? 'mudancas.obras' : 'servicos.decidir');
    if (decisao === 'aprovada') {
      // A saída anterior é conferida na hora da aprovação: o comunicado pode ter sido validado depois do pedido.
      await c.query(
        `UPDATE servicos.autorizacoes_mudanca a SET saida_anterior_validada = EXISTS (
           SELECT 1 FROM servicos.comunicados_saida s
             JOIN cadastro.vinculos v ON v.organizacao_id = s.organizacao_id AND v.id = s.vinculo_id
             JOIN cadastro.unidades u ON u.organizacao_id = v.organizacao_id AND u.id = v.unidade_id
            WHERE s.organizacao_id = a.organizacao_id AND s.estado = 'validado' AND upper(u.identificador) = upper(a.unidade_identificador)
         )
         WHERE a.organizacao_id = $1 AND a.id = $2`,
        [ctx.organizacaoId, id],
      );
      const lista = await checklistNo(c, ctx.organizacaoId, id);
      const faltas = [
        !lista.identidade && 'documento de identidade anexado',
        !lista.condicao && 'condição informada (morador, proprietário ou inquilino)',
        lista.condicao === 'morador' && !lista.comprovanteEndereco && 'comprovante de endereço anexado',
        (lista.condicao === 'inquilino' || lista.condicao === 'proprietario') && !contratoExigido(lista) && (lista.condicao === 'inquilino' ? 'contrato de aluguel anexado' : 'contrato de compra e venda anexado'),
        !lista.saidaAnteriorValidada && 'saída anterior validada',
      ].filter(Boolean);
      // Pré-requisitos da unidade: cada item precisa de aceite da administração.
      const unidadePedido = (await c.query('SELECT unidade_identificador FROM servicos.autorizacoes_mudanca WHERE organizacao_id = $1 AND id = $2', [ctx.organizacaoId, id])).rows[0];
      const pendencias = await pendenciasPreRequisitos(c, ctx.organizacaoId, unidadePedido.unidade_identificador);
      if (pendencias.pendentes.length) faltas.push(`aceite da administração nos pré-requisitos (${pendencias.pendentes.map((p) => p.rotulo).join(', ')})`);
      if (faltas.length) throw new ErroValidacao(`Não é possível aprovar: falta ${faltas.join(' e ')}`);
    }
    const r = await c.query(
      `UPDATE servicos.autorizacoes_mudanca SET estado = $3, decidido_por = $4, decidido_em = now(), motivo = $5
        WHERE organizacao_id = $1 AND id = $2 AND estado = 'aberta'
        RETURNING protocolo, nome, email, unidade_identificador, data_prevista::text AS data_prevista`,
      [ctx.organizacaoId, id, decisao, ctx.usuarioId, decisao === 'recusada' ? motivo!.trim() : null],
    );
    if (!r.rowCount) throw new ErroValidacao('Pedido não está aberto');
    const p = r.rows[0];
    if (decisao === 'aprovada') await converterCandidatoEmMorador(c, ctx, p.email);
    const lista = await checklistNo(c, ctx.organizacaoId, id);
    const sim = (b: boolean) => (b ? 'sim' : 'não');
    const linhas = [
      'MEUNIER - Decisão da autorização de mudança',
      '',
      `Protocolo: ${p.protocolo}`,
      `Solicitante: ${p.nome}`,
      `Unidade: ${p.unidade_identificador}`,
      `Data prevista da mudança: ${p.data_prevista}`,
      ...(decisao === 'aprovada' && horarioDeMudanca(p.data_prevista) ? [`Horário permitido: ${horarioDeMudanca(p.data_prevista)}`] : []),
      '',
      `Decisão: ${decisao === 'aprovada' ? 'APROVADA' : 'RECUSADA'}`,
      `Data da decisão: ${new Date().toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' })}`,
      ...(decisao === 'recusada' ? [`Motivo: ${motivo!.trim()}`] : []),
      '',
      'Requisitos verificados',
      `- Documento de identidade anexado: ${sim(lista.identidade)}`,
      `- Condição: ${lista.condicao === 'inquilino' ? 'inquilino' : lista.condicao === 'proprietario' ? 'proprietário' : 'não informada'}`,
      `- Contrato exigido anexado (${lista.condicao === 'inquilino' ? 'aluguel' : 'compra e venda'}): ${sim(contratoExigido(lista))}`,
      `- Saída anterior validada: ${sim(lista.saidaAnteriorValidada)}`,
      `- Total de documentos anexados: ${lista.totalDocumentos}`,
      '',
      'Documento emitido pelo sistema. Cópia imutável arquivada pela organização.',
    ];
    await c.query(
      `INSERT INTO servicos.decisoes_mudanca (organizacao_id, autorizacao_id, decisao, protocolo, pdf, decidido_por)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [ctx.organizacaoId, id, decisao, p.protocolo, gerarPdfTexto(linhas), ctx.usuarioId],
    );
    await registrar(c, { organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId, acao: `autorizacao_mudanca_${decisao}`, alvoTipo: 'autorizacao_mudanca', alvoId: id });
  });
}

/**
 * Aprovada a mudança, a conta de candidato da mesma pessoa vira conta de morador:
 * troca o perfil de candidato pelo de morador na organização. Sem candidato, não faz nada.
 */
async function converterCandidatoEmMorador(c: pg.PoolClient, ctx: Contexto, email: string): Promise<void> {
  const r = await c.query(
    `SELECT pa.id AS participacao_id
       FROM identidade.participacoes pa
       JOIN identidade.usuarios u ON u.id = pa.usuario_id
       JOIN identidade.participacao_papeis pr ON pr.organizacao_id = pa.organizacao_id AND pr.participacao_id = pa.id
       JOIN identidade.papeis pp ON pp.organizacao_id = pr.organizacao_id AND pp.id = pr.papel_id
      WHERE pa.organizacao_id = $1 AND lower(u.email) = lower($2) AND pa.ativo AND pp.codigo = 'candidato'`,
    [ctx.organizacaoId, email],
  );
  const participacaoId = r.rows[0]?.participacao_id as string | undefined;
  if (!participacaoId) return;

  await c.query(
    `DELETE FROM identidade.participacao_papeis pr
      USING identidade.papeis pp
      WHERE pp.organizacao_id = pr.organizacao_id AND pp.id = pr.papel_id AND pp.codigo = 'candidato'
        AND pr.organizacao_id = $1 AND pr.participacao_id = $2`,
    [ctx.organizacaoId, participacaoId],
  );
  await c.query(
    `INSERT INTO identidade.participacao_papeis (organizacao_id, participacao_id, papel_id)
     SELECT $1, $2, p.id FROM identidade.papeis p
      WHERE p.organizacao_id = $1 AND p.codigo = 'morador'
        AND NOT EXISTS (SELECT 1 FROM identidade.participacao_papeis x
                         WHERE x.organizacao_id = $1 AND x.participacao_id = $2 AND x.papel_id = p.id)`,
    [ctx.organizacaoId, participacaoId],
  );
  await registrar(c, { organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId, acao: 'candidato_virou_morador', alvoTipo: 'participacao', alvoId: participacaoId });
}

/** PDF da decisão já emitida (cópia arquivada). Exige servicos.decidir. Null se ainda não decidida. */
export async function decisaoPdfMudanca(pool: pg.Pool, ctx: Contexto, id: string): Promise<Buffer | null> {
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'servicos.decidir');
    const r = await c.query('SELECT pdf FROM servicos.decisoes_mudanca WHERE organizacao_id = $1 AND autorizacao_id = $2', [ctx.organizacaoId, id]);
    return r.rows[0]?.pdf ?? null;
  });
}

type Checklist = {
  protocolo: string; condicao: CondicaoMudanca | null; identidade: boolean; contrato: boolean; contratoAluguel: boolean;
  contratoCompraVenda: boolean; fichaCadastral: boolean; comprovanteEndereco: boolean; saidaAnteriorValidada: boolean; totalDocumentos: number;
};

/** Contrato exigido pela condição: inquilino apresenta aluguel; proprietário apresenta compra e venda. */
function contratoExigido(lista: Checklist): boolean {
  if (lista.condicao === 'inquilino') return lista.contratoAluguel;
  if (lista.condicao === 'proprietario') return lista.contratoCompraVenda;
  return false;
}

async function checklistNo(c: pg.PoolClient, organizacaoId: string, id: string): Promise<Checklist> {
  const a = (await c.query('SELECT protocolo, saida_anterior_validada, condicao FROM servicos.autorizacoes_mudanca WHERE organizacao_id = $1 AND id = $2', [organizacaoId, id])).rows[0];
  if (!a) throw new ErroValidacao('Pedido não encontrado');
  const docs = (await c.query('SELECT tipo FROM servicos.documentos_mudanca WHERE organizacao_id = $1 AND autorizacao_id = $2', [organizacaoId, id])).rows.map((r) => r.tipo as string);
  return {
    protocolo: a.protocolo,
    condicao: (a.condicao ?? null) as CondicaoMudanca | null,
    identidade: docs.includes('documento_identidade'),
    contrato: docs.includes('contrato'),
    contratoAluguel: docs.includes('contrato_aluguel'),
    contratoCompraVenda: docs.includes('contrato_compra_venda'),
    fichaCadastral: docs.includes('ficha_cadastral'),
    comprovanteEndereco: docs.includes('comprovante_endereco'),
    saidaAnteriorValidada: a.saida_anterior_validada,
    totalDocumentos: docs.length,
  };
}

/** Checklist do pedido para a administração. Exige servicos.decidir. */
export async function checklistMudanca(pool: pg.Pool, ctx: Contexto, id: string): Promise<Checklist> {
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'servicos.decidir');
    return checklistNo(c, ctx.organizacaoId, id);
  });
}

const MAX_DOCUMENTOS_POR_PEDIDO = 5;
const TIPOS_DOCUMENTO = ['documento_identidade', 'comprovante_endereco', 'contrato', 'contrato_aluguel', 'contrato_compra_venda', 'ficha_cadastral', 'outro'] as const;
export const LIMITE_BYTES_DOCUMENTO = 10 * 1024 * 1024;

/** Devolve o conteúdo original de um documento guardado (decifra se estiver cifrado). */
export function conteudoDocumentoMudanca(dados: Buffer, cifrado: boolean): Buffer {
  return cifrado ? decifrarBytes(dados) : dados;
}

/**
 * PDF real: o cabeçalho `%PDF-` abre o arquivo ou vem logo depois de espaços em branco.
 * A norma do PDF admite o cabeçalho nos primeiros 1024 bytes, e digitalizadores gravam
 * quebras de linha antes dele. Só espaço em branco é aceito antes: qualquer outro byte
 * indicaria um arquivo de outro formato se passando por PDF.
 */
function ehPdfComCabecalho(dados: Buffer): boolean {
  const limite = Math.min(dados.length, 1024);
  let i = 0;
  while (i < limite && (dados[i] === 0x0a || dados[i] === 0x0d || dados[i] === 0x20 || dados[i] === 0x09)) i++;
  return dados.length > i + 5 && dados.subarray(i, i + 5).toString('latin1') === '%PDF-';
}

/** Assinatura real do arquivo: PDF, JPEG, PNG ou WebP. Qualquer outro conteúdo é recusado. */
export function tipoDocumentoReal(dados: Buffer): string | null {
  if (ehPdfComCabecalho(dados)) return 'application/pdf';
  if (dados.length > 3 && dados[0] === 0xff && dados[1] === 0xd8 && dados[2] === 0xff) return 'image/jpeg';
  if (dados.length > 8 && dados.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (dados.length > 12 && dados.subarray(0, 4).toString('ascii') === 'RIFF' && dados.subarray(8, 12).toString('ascii') === 'WEBP') return 'image/webp';
  return null;
}

/**
 * Anexa um documento ao próprio pedido. Não exige login, mas exige protocolo E o e-mail
 * informado no pedido, para que o protocolo sozinho não permita anexar nada.
 */
export async function anexarDocumentoMudanca(
  pool: pg.Pool,
  organizacaoId: string,
  d: { protocolo: string; email: string; tipo: string; nome: string; dados: Buffer },
): Promise<void> {
  if (!(TIPOS_DOCUMENTO as readonly string[]).includes(d.tipo)) throw new ErroValidacao('Tipo de documento inválido');
  if (d.dados.length === 0 || d.dados.length > LIMITE_BYTES_DOCUMENTO) throw new ErroValidacao('Arquivo vazio ou acima de 10 MB');
  const tipoMime = tipoDocumentoReal(d.dados);
  if (!tipoMime) throw new ErroValidacao('Formato não aceito. Use PDF, JPEG, PNG ou WebP');
  // Documentos da mudança precisam ser PDF digitalizado. Foto de celular não é aceita.
  if (tipoMime !== 'application/pdf') throw new ErroValidacao('Envie o documento em PDF digitalizado (até 10 MB). Foto de celular não é aceita');
  await comOrganizacao(pool, organizacaoId, async (c) => {
    const pedido = (
      await c.query(
        `SELECT id, email_verificado_em FROM servicos.autorizacoes_mudanca
          WHERE organizacao_id = $1 AND protocolo = $2 AND lower(email) = lower($3) AND estado = 'aberta'`,
        [organizacaoId, d.protocolo.trim().toUpperCase(), d.email.trim()],
      )
    ).rows[0];
    if (!pedido) throw new ErroValidacao('Protocolo e e-mail não conferem com um pedido em aberto');
    if (!pedido.email_verificado_em) throw new ErroValidacao('Confirme primeiro o código enviado para o seu e-mail');
    const total = (await c.query('SELECT count(*)::int AS n FROM servicos.documentos_mudanca WHERE organizacao_id = $1 AND autorizacao_id = $2', [organizacaoId, pedido.id])).rows[0].n;
    if (total >= MAX_DOCUMENTOS_POR_PEDIDO) throw new ErroValidacao(`Máximo de ${MAX_DOCUMENTOS_POR_PEDIDO} documentos por pedido`);
    await c.query(
      `INSERT INTO servicos.documentos_mudanca (organizacao_id, autorizacao_id, tipo, nome, tipo_mime, tamanho, dados, cifrado)
       VALUES ($1, $2, $3, $4, $5, $6, $7, true)`,
      [organizacaoId, pedido.id, d.tipo, d.nome.trim().slice(0, 200) || 'documento', tipoMime, d.dados.length, cifrarBytes(d.dados)],
    );
    await registrar(c, { organizacaoId, acao: 'documento_mudanca_anexado', alvoTipo: 'autorizacao_mudanca', alvoId: pedido.id, dados: { tipo: d.tipo } });
  });
}

/** Protocolo em PDF com o resumo e o checklist. Exige servicos.decidir. */
export async function protocoloPdfMudanca(pool: pg.Pool, ctx: Contexto, id: string): Promise<Buffer> {
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'servicos.decidir');
    const p = (await c.query(
      `SELECT protocolo, nome, email, unidade_identificador, data_prevista::text AS data_prevista, estado, criado_em
         FROM servicos.autorizacoes_mudanca WHERE organizacao_id = $1 AND id = $2`,
      [ctx.organizacaoId, id],
    )).rows[0];
    if (!p) throw new ErroValidacao('Pedido não encontrado');
    const lista = await checklistNo(c, ctx.organizacaoId, id);
    const sim = (b: boolean) => (b ? 'sim' : 'não');
    const linhas = [
      'MEUNIER - Autorização de mudança',
      '',
      `Protocolo: ${p.protocolo}`,
      `Solicitante: ${p.nome}`,
      `Contato: ${p.email}`,
      `Unidade: ${p.unidade_identificador}`,
      `Data prevista da mudança: ${p.data_prevista}`,
      `Situação: ${p.estado}`,
      `Pedido recebido em: ${new Date(p.criado_em).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' })}`,
      '',
      'Checklist',
      `- Documento de identidade anexado: ${sim(lista.identidade)}`,
      `- Contrato anexado: ${sim(lista.contrato)}`,
      `- Ficha cadastral anexada: ${sim(lista.fichaCadastral)}`,
      `- Saída anterior validada: ${sim(lista.saidaAnteriorValidada)}`,
      `- Total de documentos: ${lista.totalDocumentos}`,
      '',
      'Documento emitido pelo sistema. A autorização depende da análise administrativa.',
    ];
    await registrar(c, { organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId, acao: 'protocolo_mudanca_emitido', alvoTipo: 'autorizacao_mudanca', alvoId: id });
    return gerarPdfTexto(linhas);
  });
}

/** Confirma o e-mail do pedido com o código enviado. Público, sem login. Código vale 15 minutos, 5 tentativas. */
export async function confirmarEmailMudanca(pool: pg.Pool, organizacaoId: string, protocolo: string, email: string, codigo: string): Promise<void> {
  // Tentativa errada é gravada fora do erro: a transação só desfaz se lançarmos antes do commit.
  const erroDoCodigo = await comOrganizacao(pool, organizacaoId, async (c): Promise<string | null> => {
    const r = await c.query(
      `SELECT id, email_codigo_hash, email_codigo_expira_em, email_codigo_tentativas, email_verificado_em
         FROM servicos.autorizacoes_mudanca
        WHERE organizacao_id = $1 AND protocolo = $2 AND lower(email) = lower($3) AND estado = 'aberta' FOR UPDATE`,
      [organizacaoId, protocolo, email.trim()],
    );
    const p = r.rows[0];
    if (!p) throw new ErroValidacao('Pedido não encontrado para este protocolo e e-mail');
    if (p.email_verificado_em) return null;
    if (p.email_codigo_tentativas >= MAX_TENTATIVAS_CODIGO) return 'Muitas tentativas. Faça um novo pedido.';
    const expirou = (await c.query('SELECT now() > $1 AS expirou', [p.email_codigo_expira_em])).rows[0].expirou;
    if (expirou) return 'O código expirou. Faça um novo pedido.';
    if (codigoHash(protocolo, codigo.trim()) !== p.email_codigo_hash) {
      await c.query('UPDATE servicos.autorizacoes_mudanca SET email_codigo_tentativas = email_codigo_tentativas + 1 WHERE organizacao_id = $1 AND id = $2', [organizacaoId, p.id]);
      return 'Código incorreto';
    }
    await c.query(
      'UPDATE servicos.autorizacoes_mudanca SET email_verificado_em = now(), email_codigo_hash = NULL WHERE organizacao_id = $1 AND id = $2',
      [organizacaoId, p.id],
    );
    return null;
  });
  if (erroDoCodigo) throw new ErroValidacao(erroDoCodigo);
}

/** Administração confirma o contato com a pessoa (telefone ou e-mail). Só depois disso os documentos são liberados. Exige servicos.decidir. */
export async function confirmarContatoMudanca(pool: pg.Pool, ctx: Contexto, id: string): Promise<void> {
  await comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'servicos.decidir');
    const r = await c.query(
      `UPDATE servicos.autorizacoes_mudanca SET contato_confirmado_em = now(), contato_confirmado_por = $3
        WHERE organizacao_id = $1 AND id = $2 AND estado = 'aberta' AND email_verificado_em IS NOT NULL AND contato_confirmado_em IS NULL`,
      [ctx.organizacaoId, id, ctx.usuarioId],
    );
    if (!r.rowCount) throw new ErroValidacao('Pedido não está pronto para confirmação de contato (e-mail ainda não verificado ou já confirmado)');
    await registrar(c, { organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId, acao: 'autorizacao_mudanca_contato_confirmado', alvoTipo: 'autorizacao_mudanca', alvoId: id });
  });
}
