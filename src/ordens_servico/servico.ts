import type pg from 'pg';
import { comOrganizacao } from '../nucleo/db';
import { exigir, permissoesEfetivas, type Contexto } from '../autorizacao/permissoes';
import { registrar } from '../auditoria/registro';
import { ErroAutorizacao, ErroValidacao } from '../nucleo/erros';
import { cifrarBytes, decifrarBytes } from '../seguranca/cripto';
import { tipoDocumentoReal } from '../servicos/servico';
import { dataValida, hojeSaoPaulo } from '../painel/datas';

export const SETORES_OS = { manutencao: 'Manutenção', seguranca: 'Segurança' } as const;
export type SetorOs = keyof typeof SETORES_OS;
export const PRIORIDADES_OS = { urgente: 'Urgente', alta: 'Alta', normal: 'Normal', baixa: 'Baixa' } as const;
export type PrioridadeOs = keyof typeof PRIORIDADES_OS;
export const ESTADOS_OS = { aberta: 'Aberta', em_execucao: 'Em execução', concluida: 'Concluída', cancelada: 'Cancelada' } as const;
export type EstadoOs = keyof typeof ESTADOS_OS;
export const FILTROS_OS = { pendentes: 'Em aberto', concluidas: 'Concluídas', canceladas: 'Canceladas', todas: 'Todas' } as const;
export type FiltroOs = keyof typeof FILTROS_OS;
export const LIMITE_FOTOS_OS = 3;
export const LIMITE_BYTES_FOTO_OS = 5 * 1024 * 1024;
export const POR_PAGINA_OS = 20;

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export type FotoEnviada = { nome: string; dados: Buffer };
export type NovaOrdem = {
  setor: string; titulo: string; descricao: string; local: string; prioridade: string;
  responsavel?: string; prazo?: string; ocorrenciaSentinel?: string; fotos?: FotoEnviada[];
};

export type OrdemLista = {
  id: string; numero: string; setor: SetorOs; titulo: string; local: string; prioridade: PrioridadeOs;
  responsavel: string | null; prazo: string | null; estado: EstadoOs; criadaEm: string;
};
export type OrdemDetalhe = OrdemLista & {
  descricao: string; ocorrenciaSentinel: string | null; executadoPor: string | null; servicoRealizado: string | null;
  motivoCancelamento: string | null;
  movimentos: { acao: EstadoOs; detalhe: string | null; autor: string; em: string }[];
  fotos: { id: string; nome: string; momento: 'pedido' | 'execucao' }[];
};

type Alcance = { setores: SetorOs[]; gerencia: boolean; executa: SetorOs[] };

/** O que a conta alcança. Setor só enxerga o próprio setor; gerência e consulta geral enxergam todos. */
async function alcance(c: pg.PoolClient, ctx: Contexto): Promise<Alcance> {
  const p = await permissoesEfetivas(c, ctx);
  if (!p.has('ordens_servico.ver')) throw new ErroAutorizacao('Sem permissão: ordens_servico.ver');
  const gerencia = p.has('ordens_servico.gerenciar');
  const todos = Object.keys(SETORES_OS) as SetorOs[];
  const doSetor = todos.filter((s) => p.has(`ordens_servico.executar_${s}`));
  return { gerencia, setores: gerencia || p.has('ordens_servico.consultar_todas') ? todos : doSetor, executa: gerencia ? todos : doSetor };
}

function texto(valor: string | undefined, rotulo: string, limite: number): string {
  const t = (valor ?? '').trim();
  if (!t || t.length > limite) throw new ErroValidacao(`Informe ${rotulo} (até ${limite} caracteres)`);
  return t;
}

function validarFotos(fotos: FotoEnviada[] = []): { nome: string; tipo: string; dados: Buffer }[] {
  if (fotos.length > LIMITE_FOTOS_OS) throw new ErroValidacao(`Envie no máximo ${LIMITE_FOTOS_OS} fotos`);
  return fotos.map((f) => {
    if (!f.dados.length || f.dados.length > LIMITE_BYTES_FOTO_OS) throw new ErroValidacao('Cada foto deve ter até 5 MB');
    const tipo = tipoDocumentoReal(f.dados);
    if (!tipo?.startsWith('image/')) throw new ErroValidacao('Foto em formato não aceito. Use JPEG, PNG ou WebP');
    return { nome: f.nome.trim().slice(0, 200) || 'foto', tipo, dados: f.dados };
  });
}

async function gravarFotos(c: pg.PoolClient, ctx: Contexto, ordemId: string, momento: 'pedido' | 'execucao', fotos: ReturnType<typeof validarFotos>) {
  for (const f of fotos) {
    await c.query(
      `INSERT INTO servicos.ordens_servico_fotos (organizacao_id, ordem_id, momento, nome, tipo, dados, criado_por)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [ctx.organizacaoId, ordemId, momento, f.nome, f.tipo, cifrarBytes(f.dados), ctx.usuarioId],
    );
  }
}

async function movimentar(c: pg.PoolClient, ctx: Contexto, ordemId: string, acao: EstadoOs, detalhe: string | null) {
  await c.query(
    'INSERT INTO servicos.ordens_servico_movimentos (organizacao_id, ordem_id, acao, detalhe, usuario_id) VALUES ($1, $2, $3, $4, $5)',
    [ctx.organizacaoId, ordemId, acao, detalhe, ctx.usuarioId],
  );
  // A auditoria não recebe textos livres, que podem conter dados pessoais.
  await registrar(c, { organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId, acao: `ordem_servico_${acao}`, alvoTipo: 'ordem_servico', alvoId: ordemId });
}

/** O que a conta pode fazer na tela (o servidor confere de novo em cada ação). */
export async function acessoOrdens(pool: pg.Pool, ctx: Contexto): Promise<Alcance> {
  return comOrganizacao(pool, ctx.organizacaoId, (c) => alcance(c, ctx));
}

/** Abre uma ordem, com número sequencial por ano. Exige ordens_servico.gerenciar. */
export async function abrirOrdem(pool: pg.Pool, ctx: Contexto, v: NovaOrdem, hoje = hojeSaoPaulo()): Promise<{ id: string; numero: string }> {
  if (!Object.hasOwn(SETORES_OS, v.setor)) throw new ErroValidacao('Escolha o setor');
  if (!Object.hasOwn(PRIORIDADES_OS, v.prioridade)) throw new ErroValidacao('Escolha a prioridade');
  const titulo = texto(v.titulo, 'o título', 200);
  const descricao = texto(v.descricao, 'a descrição', 3000);
  const local = texto(v.local, 'o local', 200);
  const responsavel = v.responsavel?.trim() ? texto(v.responsavel, 'o responsável', 200) : null;
  const prazo = v.prazo?.trim() ? dataValida(v.prazo.trim()) : null;
  if (v.prazo?.trim() && !prazo) throw new ErroValidacao('Prazo inválido');
  if (prazo && prazo < hoje) throw new ErroValidacao('O prazo não pode ser no passado');
  const sentinel = v.ocorrenciaSentinel?.trim().replace(/^#/, '') || null;
  if (sentinel && !/^\d{1,10}$/.test(sentinel)) throw new ErroValidacao('O número da ocorrência do Sentinel deve ter só algarismos');
  const fotos = validarFotos(v.fotos);
  const ano = Number(hoje.slice(0, 4));

  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'ordens_servico.gerenciar');
    // Trava por organização: duas aberturas simultâneas não recebem o mesmo número.
    await c.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 0))', [`ordens_servico:${ctx.organizacaoId}`]);
    const r = await c.query(
      `INSERT INTO servicos.ordens_servico
         (organizacao_id, ano, sequencia, setor, titulo, descricao, local_servico, prioridade, responsavel, prazo, ocorrencia_sentinel, criado_por)
       SELECT $1, $2::int, COALESCE(max(sequencia), 0) + 1, $3, $4, $5, $6, $7, $8, $9::date, $10, $11
         FROM servicos.ordens_servico WHERE organizacao_id = $1 AND ano = $2::int
       RETURNING id, sequencia`,
      [ctx.organizacaoId, ano, v.setor, titulo, descricao, local, v.prioridade, responsavel, prazo, sentinel, ctx.usuarioId],
    );
    const id = r.rows[0].id as string;
    await gravarFotos(c, ctx, id, 'pedido', fotos);
    await movimentar(c, ctx, id, 'aberta', null);
    return { id, numero: numeroOs(ano, r.rows[0].sequencia as number) };
  });
}

export const numeroOs = (ano: number, sequencia: number) => `OS-${ano}-${String(sequencia).padStart(4, '0')}`;

const COLUNAS = `o.id, o.ano, o.sequencia, o.setor, o.titulo, o.local_servico, o.prioridade, o.responsavel, o.prazo::text AS prazo, o.estado,
  to_char(o.criado_em AT TIME ZONE 'America/Sao_Paulo', 'YYYY-MM-DD') AS criada_em`;

function linha(r: Record<string, unknown>): OrdemLista {
  return {
    id: r.id as string, numero: numeroOs(r.ano as number, r.sequencia as number), setor: r.setor as SetorOs, titulo: r.titulo as string,
    local: r.local_servico as string, prioridade: r.prioridade as PrioridadeOs, responsavel: r.responsavel as string | null,
    prazo: r.prazo as string | null, estado: r.estado as EstadoOs, criadaEm: r.criada_em as string,
  };
}

const ESTADOS_DO_FILTRO: Record<FiltroOs, EstadoOs[]> = {
  pendentes: ['aberta', 'em_execucao'], concluidas: ['concluida'], canceladas: ['cancelada'], todas: ['aberta', 'em_execucao', 'concluida', 'cancelada'],
};

/** Lista limitada aos setores da conta. Em aberto primeiro; depois urgência, prazo e número. */
export async function listarOrdens(pool: pg.Pool, ctx: Contexto, f: { filtro?: string; setor?: string; pagina?: number } = {}) {
  const filtro: FiltroOs = f.filtro && Object.hasOwn(FILTROS_OS, f.filtro) ? (f.filtro as FiltroOs) : 'pendentes';
  const pagina = Number.isInteger(f.pagina) && f.pagina! > 0 ? Math.min(f.pagina!, 10000) : 1;
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    const a = await alcance(c, ctx);
    const setor = f.setor && Object.hasOwn(SETORES_OS, f.setor) ? (f.setor as SetorOs) : null;
    const setores = setor ? a.setores.filter((s) => s === setor) : a.setores;
    const params = [ctx.organizacaoId, setores, ESTADOS_DO_FILTRO[filtro]];
    const onde = 'o.organizacao_id = $1 AND o.setor = ANY($2::text[]) AND o.estado = ANY($3::text[])';
    const total = (await c.query(`SELECT count(*)::int AS n FROM servicos.ordens_servico o WHERE ${onde}`, params)).rows[0].n as number;
    const r = await c.query(
      `SELECT ${COLUNAS} FROM servicos.ordens_servico o WHERE ${onde}
        ORDER BY (o.estado IN ('concluida','cancelada')), o.encerrado_em DESC NULLS FIRST,
                 array_position(ARRAY['urgente','alta','normal','baixa'], o.prioridade), o.prazo NULLS LAST, o.ano, o.sequencia
        LIMIT ${POR_PAGINA_OS} OFFSET $4`,
      [...params, (pagina - 1) * POR_PAGINA_OS],
    );
    return { itens: r.rows.map(linha), total, filtro, setor, pagina, acesso: a };
  });
}

/** Detalhe da ordem, ou null se não existir ou for de setor fora do alcance da conta. */
export async function obterOrdem(pool: pg.Pool, ctx: Contexto, id: string): Promise<OrdemDetalhe | null> {
  if (!UUID.test(id)) return null;
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    const a = await alcance(c, ctx);
    const r = (await c.query(
      `SELECT ${COLUNAS}, o.descricao, o.ocorrencia_sentinel, o.executado_por, o.servico_realizado, o.motivo_cancelamento
         FROM servicos.ordens_servico o WHERE o.organizacao_id = $1 AND o.id = $2 AND o.setor = ANY($3::text[])`,
      [ctx.organizacaoId, id, a.setores],
    )).rows[0];
    if (!r) return null;
    const mov = await c.query(
      `SELECT m.acao, m.detalhe, COALESCE(u.nome, '') AS autor, to_char(m.criado_em AT TIME ZONE 'America/Sao_Paulo', 'DD/MM/YYYY HH24:MI') AS em
         FROM servicos.ordens_servico_movimentos m LEFT JOIN identidade.usuarios u ON u.id = m.usuario_id
        WHERE m.organizacao_id = $1 AND m.ordem_id = $2 ORDER BY m.id`, [ctx.organizacaoId, id]);
    const fotos = await c.query(
      'SELECT id, nome, momento FROM servicos.ordens_servico_fotos WHERE organizacao_id = $1 AND ordem_id = $2 ORDER BY criado_em, id', [ctx.organizacaoId, id]);
    return {
      ...linha(r), descricao: r.descricao, ocorrenciaSentinel: r.ocorrencia_sentinel, executadoPor: r.executado_por,
      servicoRealizado: r.servico_realizado, motivoCancelamento: r.motivo_cancelamento, movimentos: mov.rows, fotos: fotos.rows,
    };
  });
}

/** Trava a ordem e confere o alcance antes de qualquer mudança. */
async function ordemParaMudar(c: pg.PoolClient, ctx: Contexto, id: string, permitidos: EstadoOs[], so: 'gerencia' | 'execucao') {
  if (!UUID.test(id)) throw new ErroValidacao('Ordem de serviço não encontrada');
  const a = await alcance(c, ctx);
  if (so === 'gerencia' && !a.gerencia) throw new ErroAutorizacao('Sem permissão: ordens_servico.gerenciar');
  const o = (await c.query('SELECT setor, estado FROM servicos.ordens_servico WHERE organizacao_id = $1 AND id = $2 FOR UPDATE', [ctx.organizacaoId, id])).rows[0] as { setor: SetorOs; estado: EstadoOs } | undefined;
  if (!o || !a.setores.includes(o.setor)) throw new ErroValidacao('Ordem de serviço não encontrada');
  if (so === 'execucao' && !a.executa.includes(o.setor)) throw new ErroAutorizacao('Sua conta só consulta as ordens deste setor');
  if (!permitidos.includes(o.estado)) throw new ErroValidacao(`Esta ordem está ${ESTADOS_OS[o.estado].toLowerCase()} e não aceita esta ação`);
}

export async function iniciarOrdem(pool: pg.Pool, ctx: Contexto, id: string): Promise<void> {
  await comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await ordemParaMudar(c, ctx, id, ['aberta'], 'execucao');
    await c.query("UPDATE servicos.ordens_servico SET estado = 'em_execucao' WHERE organizacao_id = $1 AND id = $2", [ctx.organizacaoId, id]);
    await movimentar(c, ctx, id, 'em_execucao', null);
  });
}

export async function concluirOrdem(pool: pg.Pool, ctx: Contexto, id: string, v: { executadoPor: string; servicoRealizado: string; fotos?: FotoEnviada[] }): Promise<void> {
  const executadoPor = texto(v.executadoPor, 'quem executou', 200);
  const servico = texto(v.servicoRealizado, 'o serviço realizado', 3000);
  const fotos = validarFotos(v.fotos);
  await comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await ordemParaMudar(c, ctx, id, ['em_execucao'], 'execucao');
    await c.query(
      `UPDATE servicos.ordens_servico SET estado = 'concluida', executado_por = $3, servico_realizado = $4, encerrado_em = now()
        WHERE organizacao_id = $1 AND id = $2`, [ctx.organizacaoId, id, executadoPor, servico]);
    await gravarFotos(c, ctx, id, 'execucao', fotos);
    await movimentar(c, ctx, id, 'concluida', null);
  });
}

/** Cancela com motivo. Só a gerência. */
export async function cancelarOrdem(pool: pg.Pool, ctx: Contexto, id: string, motivo: string): Promise<void> {
  const m = texto(motivo, 'o motivo do cancelamento', 1000);
  await comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await ordemParaMudar(c, ctx, id, ['aberta', 'em_execucao'], 'gerencia');
    await c.query(
      `UPDATE servicos.ordens_servico SET estado = 'cancelada', motivo_cancelamento = $3, encerrado_em = now()
        WHERE organizacao_id = $1 AND id = $2`, [ctx.organizacaoId, id, m]);
    await movimentar(c, ctx, id, 'cancelada', m);
  });
}

/** Foto da ordem, com o mesmo alcance por setor da ordem. */
export async function baixarFotoOrdem(pool: pg.Pool, ctx: Contexto, fotoId: string): Promise<{ nome: string; tipo: string; dados: Buffer } | null> {
  if (!UUID.test(fotoId)) return null;
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    const a = await alcance(c, ctx);
    const r = (await c.query(
      `SELECT f.nome, f.tipo, f.dados FROM servicos.ordens_servico_fotos f
         JOIN servicos.ordens_servico o ON o.organizacao_id = f.organizacao_id AND o.id = f.ordem_id
        WHERE f.organizacao_id = $1 AND f.id = $2 AND o.setor = ANY($3::text[])`, [ctx.organizacaoId, fotoId, a.setores])).rows[0];
    return r ? { nome: r.nome, tipo: r.tipo, dados: decifrarBytes(r.dados as Buffer) } : null;
  });
}
