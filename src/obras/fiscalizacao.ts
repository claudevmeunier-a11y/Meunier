import { randomBytes } from 'node:crypto';
import type pg from 'pg';
import { comOrganizacao } from '../nucleo/db';
import { permissoesEfetivas, type Contexto } from '../autorizacao/permissoes';
import { registrar } from '../auditoria/registro';
import { ErroAutorizacao, ErroValidacao } from '../nucleo/erros';
import { cifrarBytes, decifrarBytes } from '../seguranca/cripto';
import { tipoDocumentoReal } from '../servicos/servico';
import { dataValida, somarDias } from '../painel/datas';
import { somarDiasUteis } from './calendario';
import { MANUAL_INFRACOES } from './manual_infracoes';

export const ETAPAS_FISCALIZACAO = {
  orientacao: 'Orientação verbal', notificada: 'Notificação de infração', multada: 'Multa',
  extrajudicial: 'Notificação extrajudicial', regularizada: 'Regularizada',
} as const;
export type EtapaFiscalizacao = keyof typeof ETAPAS_FISCALIZACAO;
export type Setor = 'obras' | 'juridico';
export const MEIOS_ENTREGA = { encomendas: 'Setor de encomendas', unidade: 'Na unidade', correios: 'Correios (AR)', email: 'E-mail', recusa: 'Recusa' } as const;
const PERMISSAO = { obras: 'obras.processos', juridico: 'obras.juridico' } as const;

export type Fiscalizacao = {
  id: string; protocolo: string; unidade: string; setor: Setor; codigo: string; titulo: string; descricao: string;
  dispositivo: string; providencia: string; prazo: string; etapa: EtapaFiscalizacao; constatadaEm: string; revisitaEm: string;
  emitidaEm: string | null; recebidaEm: string | null; prazoFim: string | null;
};
export type Registro = { id: string; acao: string; mensagem: string | null; valorCentavos: number | null; vencimento: string | null; anexoNome: string | null; autor: string; quando: string };
export type Anexo = { nome: string; dados: Buffer };

const UUID = /^[0-9a-f-]{36}$/i;
export const dataBr = (d: string) => d.split('-').reverse().join('/');
export const reais = (centavos: number) => (centavos / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

/** Setores em que a conta atua. Sem nenhum, não há acesso. */
export async function setoresDe(c: pg.PoolClient, ctx: Contexto): Promise<Setor[]> {
  const p = await permissoesEfetivas(c, ctx);
  const setores = (['obras', 'juridico'] as const).filter((s) => p.has(PERMISSAO[s]));
  if (!setores.length) throw new ErroAutorizacao('Sem permissão para a fiscalização');
  return setores;
}

/** Cada setor vê os próprios casos; o Jurídico também vê os de Obras que já chegaram à multa. `$2` = setores. */
const VISIVEL = `(f.setor = ANY($2) OR ('juridico' = ANY($2) AND f.etapa IN ('multada','extrajudicial')))`;
const COLUNAS = `f.id, f.protocolo, f.unidade_identificador AS unidade, f.setor, f.codigo, f.titulo, f.descricao, f.dispositivo, f.providencia,
  CASE f.contagem WHEN 'imediato' THEN 'imediato' WHEN 'uteis' THEN f.prazo_dias || ' dias úteis' ELSE f.prazo_dias || ' dias corridos' END AS prazo,
  f.etapa, f.constatada_em::text AS "constatadaEm", f.revisita_em::text AS "revisitaEm", f.emitida_em::text AS "emitidaEm",
  f.recebida_em::text AS "recebidaEm", f.prazo_fim::text AS "prazoFim"`;

export async function painelFiscalizacao(pool: pg.Pool, ctx: Contexto) {
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    const setores = await setoresDe(c, ctx);
    const casos = (await c.query(
      `SELECT ${COLUNAS} FROM servicos.fiscalizacoes f WHERE f.organizacao_id = $1 AND ${VISIVEL}
        ORDER BY f.etapa = 'regularizada', f.criado_em DESC`, [ctx.organizacaoId, setores])).rows as Fiscalizacao[];
    const infracoes = (await c.query(
      `SELECT codigo, titulo FROM servicos.infracoes_catalogo WHERE organizacao_id = $1
          AND CASE WHEN codigo LIKE 'OB-%' THEN 'obras' ELSE 'juridico' END = ANY($2) ORDER BY codigo`,
      [ctx.organizacaoId, setores])).rows as { codigo: string; titulo: string }[];
    const unidades = (await c.query(
      'SELECT id, identificador FROM cadastro.unidades WHERE organizacao_id = $1 AND desativada_em IS NULL ORDER BY identificador',
      [ctx.organizacaoId])).rows as { id: string; identificador: string }[];
    return { setores, casos, infracoes, unidades };
  });
}

/** Carrega o manual padrão na organização. Itens já existentes não são alterados. */
export async function carregarManual(pool: pg.Pool, ctx: Contexto): Promise<void> {
  await comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await setoresDe(c, ctx);
    for (const item of MANUAL_INFRACOES) {
      await c.query(
        `INSERT INTO servicos.infracoes_catalogo (organizacao_id, codigo, titulo, dispositivo, providencia, prazo_dias, contagem)
         VALUES ($1, $2, $3, $4, $5, $6, $7) ON CONFLICT DO NOTHING`, [ctx.organizacaoId, ...item]);
    }
    await registrar(c, { organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId, acao: 'manual_infracoes_carregado', alvoTipo: 'infracoes_catalogo' });
  });
}

function validarAnexo(a: Anexo): string {
  const mime = tipoDocumentoReal(a.dados);
  if (!mime || a.dados.length > 10 * 1024 * 1024) throw new ErroValidacao('Anexo deve ser PDF ou foto, com até 10 MB');
  return mime;
}

async function anotar(c: pg.PoolClient, ctx: Contexto, id: string, acao: string, x: { mensagem?: string; valor?: number; vencimento?: string; anexo?: Anexo } = {}) {
  const mime = x.anexo ? validarAnexo(x.anexo) : null;
  await c.query(
    `INSERT INTO servicos.fiscalizacoes_historico (organizacao_id, fiscalizacao_id, acao, mensagem, valor_centavos, vencimento, anexo_nome, anexo_tipo, anexo_dados, usuario_id)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
    [ctx.organizacaoId, id, acao, x.mensagem || null, x.valor ?? null, x.vencimento ?? null,
      x.anexo ? x.anexo.nome.trim().slice(0, 200) || 'anexo' : null, mime, x.anexo ? cifrarBytes(x.anexo.dados) : null, ctx.usuarioId]);
  await registrar(c, { organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId, acao: 'fiscalizacao_registro', alvoTipo: 'fiscalizacao', alvoId: id, dados: { acao } });
}

/** Primeiro passo: orientação verbal na visita, com nova vistoria em uma semana. */
export async function registrarOrientacao(pool: pg.Pool, ctx: Contexto, v: Orientacao, hoje: string): Promise<string> {
  return comOrganizacao(pool, ctx.organizacaoId, (c) => orientarEm(c, ctx, v, hoje));
}

export type Orientacao = { unidadeId: string; codigo: string; descricao: string; data: string; anexo?: Anexo };

/** A mesma orientação dentro de uma transação já aberta (usada pela agenda de vistorias). */
export async function orientarEm(c: pg.PoolClient, ctx: Contexto, v: Orientacao, hoje: string): Promise<string> {
  const descricao = v.descricao.trim();
  if (!descricao || descricao.length > 3000) throw new ErroValidacao('Descreva o que foi visto (até 3000 caracteres)');
  if (!dataValida(v.data) || v.data > hoje) throw new ErroValidacao('Informe a data da visita');
  if (!UUID.test(v.unidadeId)) throw new ErroValidacao('Escolha a unidade');
  const setores = await setoresDe(c, ctx);
  const item = (await c.query('SELECT * FROM servicos.infracoes_catalogo WHERE organizacao_id = $1 AND codigo = $2', [ctx.organizacaoId, v.codigo])).rows[0];
  if (!item) throw new ErroValidacao('Escolha a infração');
  const setor: Setor = v.codigo.startsWith('OB-') ? 'obras' : 'juridico';
  if (!setores.includes(setor)) throw new ErroAutorizacao('Esta infração é de outro setor');
  const unidade = (await c.query('SELECT identificador FROM cadastro.unidades WHERE organizacao_id = $1 AND id = $2', [ctx.organizacaoId, v.unidadeId])).rows[0];
  if (!unidade) throw new ErroValidacao('Unidade não encontrada');
  const protocolo = `FS-${hoje.replace(/-/g, '')}-${randomBytes(3).toString('hex').toUpperCase()}`;
  const id = (await c.query(
    `INSERT INTO servicos.fiscalizacoes (organizacao_id, protocolo, unidade_id, unidade_identificador, setor, codigo, titulo, descricao,
       dispositivo, providencia, prazo_dias, contagem, constatada_em, revisita_em, criado_por)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15) RETURNING id`,
    [ctx.organizacaoId, protocolo, v.unidadeId, unidade.identificador, setor, item.codigo, item.titulo, descricao,
      item.dispositivo, item.providencia, item.prazo_dias, item.contagem, v.data, somarDias(v.data, 7), ctx.usuarioId])).rows[0].id as string;
  await anotar(c, ctx, id, 'Orientação verbal', { anexo: v.anexo });
  return id;
}

export type AcaoFiscalizacao = 'vistoria' | 'notificar' | 'receber' | 'multar' | 'extrajudicial' | 'regularizar';

/** Ações cabíveis no caso, para a tela e para o servidor. */
export function acoesDe(f: Pick<Fiscalizacao, 'setor' | 'etapa' | 'recebidaEm' | 'emitidaEm' | 'prazoFim'>, setores: readonly Setor[], hoje: string): AcaoFiscalizacao[] {
  const meu = setores.includes(f.setor);
  const acoes: AcaoFiscalizacao[] = [];
  if (f.etapa === 'regularizada') return acoes;
  if (meu) {
    acoes.push('vistoria');
    if (f.etapa === 'orientacao') acoes.push('notificar');
    if ((f.etapa === 'notificada' || f.etapa === 'multada') && !f.recebidaEm) acoes.push('receber');
    // Primeira multa: prazo da notificação vencido. Nova multa: a cada 10 dias corridos sem sanar.
    if ((f.etapa === 'notificada' && f.prazoFim && f.prazoFim < hoje) || (f.etapa === 'multada' && f.emitidaEm && somarDias(f.emitidaEm, 10) <= hoje)) acoes.push('multar');
    acoes.push('regularizar');
  }
  if (f.etapa === 'multada' && setores.includes('juridico')) acoes.push('extrajudicial');
  return acoes;
}

export type DadosAcao = {
  acao: string; mensagem?: string; anexo?: Anexo;
  meio?: string; data?: string; recebidoPor?: string;
  taxa?: string; multiplicador?: number; reincidencia?: boolean; assinada?: boolean;
};

export async function agirNaFiscalizacao(pool: pg.Pool, ctx: Contexto, id: string, d: DadosAcao, hoje: string): Promise<void> {
  if (!UUID.test(id)) throw new ErroValidacao('Caso não encontrado');
  const mensagem = d.mensagem?.trim().slice(0, 3000) ?? '';
  await comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    const setores = await setoresDe(c, ctx);
    const f = (await c.query(`SELECT ${COLUNAS}, f.prazo_dias, f.contagem FROM servicos.fiscalizacoes f
      WHERE f.organizacao_id = $1 AND ${VISIVEL} AND f.id = $3 FOR UPDATE`, [ctx.organizacaoId, setores, id])).rows[0];
    if (!f) throw new ErroValidacao('Caso não encontrado');
    const acao = d.acao as AcaoFiscalizacao;
    if (!acoesDe(f, setores, hoje).includes(acao)) throw new ErroValidacao('Esta ação não cabe na etapa atual');
    const mudar = (campos: string, valores: unknown[]) => c.query(
      `UPDATE servicos.fiscalizacoes SET ${campos} WHERE organizacao_id = $1 AND id = $2`, [ctx.organizacaoId, id, ...valores]);
    const entrega = () => `Retirada até ${dataBr(somarDiasUteis(hoje, 3))}; postar com AR em ${dataBr(somarDiasUteis(hoje, 4))}.`;

    if (acao === 'vistoria') {
      if (!mensagem) throw new ErroValidacao('Escreva o que foi visto');
      await anotar(c, ctx, id, 'Vistoria', { mensagem, anexo: d.anexo });
    } else if (acao === 'notificar') {
      await mudar(`etapa = 'notificada', emitida_em = $3`, [hoje]);
      await anotar(c, ctx, id, 'Notificação de infração emitida', { mensagem: [entrega(), mensagem].filter(Boolean).join(' '), anexo: d.anexo });
    } else if (acao === 'receber') {
      const data = dataValida(d.data);
      if (!data || data > hoje || data < f.emitidaEm) throw new ErroValidacao('Informe a data do recebimento, entre a emissão e hoje');
      if (!Object.hasOwn(MEIOS_ENTREGA, d.meio ?? '')) throw new ErroValidacao('Informe como foi entregue');
      // Só a notificação de infração tem prazo contado do recebimento; na multa os prazos correm da emissão.
      const prazo = f.etapa !== 'notificada' ? null
        : f.contagem === 'uteis' ? somarDiasUteis(data, f.prazo_dias)
        : f.contagem === 'corridos' ? somarDias(data, f.prazo_dias) : data;
      await mudar('recebida_em = $3, prazo_fim = coalesce($4, prazo_fim)', [data, prazo]);
      const quem = d.recebidoPor?.trim().slice(0, 120);
      await anotar(c, ctx, id, `Recebimento protocolado: ${MEIOS_ENTREGA[d.meio as keyof typeof MEIOS_ENTREGA]}`, {
        mensagem: [`Em ${dataBr(data)}${quem ? `, por ${quem}` : ''}.`, prazo && `Prazo até ${dataBr(prazo)}.`, mensagem].filter(Boolean).join(' '), anexo: d.anexo });
    } else if (acao === 'multar') {
      const taxa = Math.round(Number((d.taxa ?? '').replace(/\./g, '').replace(',', '.')) * 100);
      const vezes = d.multiplicador ?? 0;
      if (!Number.isSafeInteger(taxa) || taxa <= 0) throw new ErroValidacao('Informe a taxa associativa vigente (ex.: 500,00)');
      if (!Number.isInteger(vezes) || vezes < 1 || vezes > 10) throw new ErroValidacao('O multiplicador vai de 1 a 10 taxas');
      if (!d.assinada) throw new ErroValidacao('A multa exige a assinatura do Diretor Presidente');
      const valor = taxa * vezes * (d.reincidencia ? 2 : 1);
      const vencimento = somarDias(hoje, 15);
      await mudar(`etapa = 'multada', emitida_em = $3, recebida_em = NULL, prazo_fim = NULL`, [hoje]);
      await anotar(c, ctx, id, d.reincidencia ? 'Multa emitida (reincidência)' : 'Multa emitida', {
        valor, vencimento, anexo: d.anexo,
        mensagem: [`Com 10% de desconto até o vencimento: ${reais(Math.round(valor * 0.9))}. Recurso até ${dataBr(vencimento)}.`, entrega(), mensagem].filter(Boolean).join(' ') });
    } else if (acao === 'extrajudicial') {
      if (!mensagem) throw new ErroValidacao('Descreva a notificação extrajudicial');
      await mudar(`etapa = 'extrajudicial'`, []);
      await anotar(c, ctx, id, 'Notificação extrajudicial', { mensagem, anexo: d.anexo });
    } else {
      if (!mensagem) throw new ErroValidacao('Informe como foi regularizado');
      await mudar(`etapa = 'regularizada'`, []);
      await anotar(c, ctx, id, 'Regularizada', { mensagem, anexo: d.anexo });
    }
  });
}

export async function detalheFiscalizacao(pool: pg.Pool, ctx: Contexto, id: string) {
  if (!UUID.test(id)) return null;
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    const setores = await setoresDe(c, ctx);
    const caso = (await c.query(`SELECT ${COLUNAS} FROM servicos.fiscalizacoes f WHERE f.organizacao_id = $1 AND ${VISIVEL} AND f.id = $3`,
      [ctx.organizacaoId, setores, id])).rows[0] as Fiscalizacao | undefined;
    if (!caso) return null;
    const historico = (await c.query(
      `SELECT h.id::text AS id, h.acao, h.mensagem, h.valor_centavos::int AS "valorCentavos", h.vencimento::text AS vencimento,
              h.anexo_nome AS "anexoNome", coalesce(u.nome, '') AS autor, to_char(h.criado_em AT TIME ZONE 'America/Sao_Paulo', 'DD/MM/YYYY HH24:MI') AS quando
         FROM servicos.fiscalizacoes_historico h LEFT JOIN identidade.usuarios u ON u.id = h.usuario_id
        WHERE h.organizacao_id = $1 AND h.fiscalizacao_id = $2 ORDER BY h.id`, [ctx.organizacaoId, id])).rows as Registro[];
    // Reincidência: multa anterior da mesma infração na mesma unidade.
    const reincidente = Boolean((await c.query(
      `SELECT 1 FROM servicos.fiscalizacoes o JOIN servicos.fiscalizacoes a ON a.organizacao_id = o.organizacao_id AND a.unidade_id = o.unidade_id AND a.codigo = o.codigo AND a.id <> o.id
         JOIN servicos.fiscalizacoes_historico h ON h.organizacao_id = a.organizacao_id AND h.fiscalizacao_id = a.id AND h.valor_centavos IS NOT NULL
        WHERE o.organizacao_id = $1 AND o.id = $2 AND a.criado_em < o.criado_em LIMIT 1`, [ctx.organizacaoId, id])).rowCount);
    return { caso, historico, setores, reincidente };
  });
}

export async function baixarAnexoFiscalizacao(pool: pg.Pool, ctx: Contexto, registroId: string): Promise<{ nome: string; tipo: string; dados: Buffer } | null> {
  if (!/^\d{1,18}$/.test(registroId)) return null;
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    const setores = await setoresDe(c, ctx);
    const r = (await c.query(
      `SELECT h.anexo_nome, h.anexo_tipo, h.anexo_dados, f.id AS caso FROM servicos.fiscalizacoes_historico h
         JOIN servicos.fiscalizacoes f ON f.organizacao_id = h.organizacao_id AND f.id = h.fiscalizacao_id
        WHERE h.organizacao_id = $1 AND ${VISIVEL} AND h.id = $3 AND h.anexo_dados IS NOT NULL`,
      [ctx.organizacaoId, setores, registroId])).rows[0];
    if (!r) return null;
    await registrar(c, { organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId, acao: 'fiscalizacao_anexo_aberto', alvoTipo: 'fiscalizacao', alvoId: r.caso as string });
    return { nome: r.anexo_nome as string, tipo: r.anexo_tipo as string, dados: decifrarBytes(r.anexo_dados as Buffer) };
  });
}
