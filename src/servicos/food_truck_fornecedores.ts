import type pg from 'pg';
import { comOrganizacao } from '../nucleo/db';
import { exigir, permissoesEfetivas, type Contexto } from '../autorizacao/permissoes';
import type { CategoriaFoodTruck } from './food_truck';

/**
 * Fornecedores (fichas de Food Truck) para a Administração. Somente leitura, com food_truck.gerenciar.
 * As situações são derivadas dos dados existentes; nenhuma regra nova é criada:
 * - cadastral: completo quando responsável, CPF, endereço, placa e documento estão preenchidos;
 * - documental: pendente quando não há documento enviado;
 * - operacional: bloqueado (bloqueado_ate no futuro) ou liberado.
 */
export type SituacaoOperacional = 'liberado' | 'bloqueado';

export type FiltrosFornecedores = {
  busca?: string;
  categoria?: CategoriaFoodTruck;
  cadastro?: 'completo' | 'incompleto';
  documento?: 'pendente' | 'enviado';
  operacional?: SituacaoOperacional;
  analise?: 'em_analise' | 'aprovado' | 'correcao';
};

export type FornecedorResumo = {
  usuarioId: string;
  nome: string;
  categoria: CategoriaFoodTruck;
  responsavel: string | null;
  whatsapp: string;
  placa: string | null;
  temDocumento: boolean;
  cadastroCompleto: boolean;
  operacional: SituacaoOperacional;
  bloqueadoAte: string | null;
  proximaVisita: string | null;
  visitasRealizadas: number;
  situacaoCadastro: 'em_analise' | 'aprovado' | 'correcao';
};

const SITUACAO_SQL = `CASE WHEN f.bloqueado_ate IS NOT NULL AND f.bloqueado_ate >= $1::date THEN 'bloqueado' ELSE 'liberado' END`;
const COMPLETO_SQL = `(f.responsavel_nome IS NOT NULL AND f.cpf_cifrado IS NOT NULL AND f.endereco IS NOT NULL
                       AND f.placa IS NOT NULL AND f.documento IS NOT NULL)`;

export async function listarFornecedores(pool: pg.Pool, ctx: Contexto, hoje: string, filtros: FiltrosFornecedores = {}): Promise<FornecedorResumo[]> {
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'food_truck.gerenciar');
    const cond: string[] = [];
    const args: unknown[] = [hoje];
    const busca = filtros.busca?.trim().slice(0, 100);
    if (busca) {
      args.push(`%${busca.replace(/[\\%_]/g, (m) => `\\${m}`)}%`);
      cond.push(`(f.nome ILIKE $${args.length} OR f.responsavel_nome ILIKE $${args.length})`);
    }
    if (filtros.categoria) { args.push(filtros.categoria); cond.push(`f.tipo_comida = $${args.length}`); }
    if (filtros.cadastro) cond.push(filtros.cadastro === 'completo' ? COMPLETO_SQL : `NOT ${COMPLETO_SQL}`);
    if (filtros.documento) cond.push(filtros.documento === 'pendente' ? 'f.documento IS NULL' : 'f.documento IS NOT NULL');
    if (filtros.analise) { args.push(filtros.analise); cond.push(`f.situacao_cadastro = $${args.length}`); }
    if (filtros.operacional) { args.push(filtros.operacional); cond.push(`${SITUACAO_SQL} = $${args.length}`); }
    const r = await c.query(
      `SELECT f.usuario_id, f.nome, f.tipo_comida, f.responsavel_nome, f.whatsapp, f.placa, f.situacao_cadastro,
              (f.documento IS NOT NULL) AS tem_documento, ${COMPLETO_SQL} AS completo,
              ${SITUACAO_SQL} AS operacional, to_char(f.bloqueado_ate, 'YYYY-MM-DD') AS bloqueado_ate,
              (SELECT to_char(min(a.data), 'YYYY-MM-DD') FROM servicos.agendamentos_food_truck a
                WHERE a.agendado_por = f.usuario_id AND a.estado IN ('agendada','confirmada') AND a.data >= $1::date) AS proxima,
              (SELECT count(*) FROM servicos.agendamentos_food_truck a
                WHERE a.agendado_por = f.usuario_id AND a.estado = 'confirmada' AND a.data < $1::date) AS realizadas
         FROM servicos.fichas_food_truck f
        ${cond.length ? `WHERE ${cond.join(' AND ')}` : ''}
        ORDER BY f.nome
        LIMIT 500`,
      args,
    );
    return r.rows.map((l) => ({
      usuarioId: l.usuario_id as string,
      nome: l.nome as string,
      categoria: l.tipo_comida as CategoriaFoodTruck,
      responsavel: (l.responsavel_nome as string | null) ?? null,
      whatsapp: l.whatsapp as string,
      placa: (l.placa as string | null) ?? null,
      temDocumento: Boolean(l.tem_documento),
      cadastroCompleto: Boolean(l.completo),
      operacional: l.operacional as SituacaoOperacional,
      bloqueadoAte: (l.bloqueado_ate as string | null) ?? null,
      proximaVisita: (l.proxima as string | null) ?? null,
      visitasRealizadas: Number(l.realizadas),
      situacaoCadastro: l.situacao_cadastro,
    }));
  });
}

export type VisitaDoFornecedor = { id: string; data: string; categoria: CategoriaFoodTruck; estado: string; solicitadoEm: string };

export type FichaFornecedorAdmin = FornecedorResumo & {
  /** E-mail da conta do fornecedor (login). */
  email: string | null;
  descricao: string;
  cardapioUrl: string | null;
  /** Só com food_truck.documentos (dado pessoal). */
  endereco: string | null;
  veiculo: { tipo: string | null; marca: string | null; modelo: string | null; cor: string | null };
  documentoNome: string | null;
  documentoTipo: string | null;
  regulamentoAceitoEm: string | null;
  /** O PDF foi trocado depois do último aceite (ou nunca houve aceite). */
  regulamentoPendente: boolean;
  atualizadoEm: string;
  bloqueiosAplicados: number;
  faltasRegistradas: number;
  motivoCorrecao: string | null;
  analisadoEm: string | null;
  visitas: VisitaDoFornecedor[];
  filaAtiva: { data: string; categoria: CategoriaFoodTruck; estado: string; protocolo: string | null }[];
};

export async function fichaFornecedorAdmin(pool: pg.Pool, ctx: Contexto, usuarioId: string, hoje: string): Promise<FichaFornecedorAdmin | null> {
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'food_truck.gerenciar');
    const podeDadosPessoais = (await permissoesEfetivas(c, ctx)).has('food_truck.documentos');
    const r = await c.query(
      `SELECT f.usuario_id, (SELECT u.email FROM identidade.usuarios u WHERE u.id = f.usuario_id) AS email, f.nome, f.tipo_comida, f.descricao, f.whatsapp, f.cardapio_url, f.responsavel_nome, f.endereco, f.placa,
              f.tipo_veiculo, f.marca_veiculo, f.modelo_veiculo, f.cor_veiculo, f.documento_nome, f.documento_tipo,
              (f.documento IS NOT NULL) AS tem_documento, ${COMPLETO_SQL} AS completo,
              ${SITUACAO_SQL} AS operacional, to_char(f.bloqueado_ate, 'YYYY-MM-DD') AS bloqueado_ate,
              f.bloqueios_aplicados, f.regulamento_aceito_em, f.atualizado_em,
              EXISTS (SELECT 1 FROM servicos.regulamentos r WHERE r.organizacao_id = f.organizacao_id AND r.chave = 'food_truck'
                        AND (f.regulamento_aceito_em IS NULL OR f.regulamento_aceito_em < r.atualizado_em)) AS regulamento_pendente,
              f.situacao_cadastro, f.motivo_correcao, f.analisado_em
         FROM servicos.fichas_food_truck f WHERE f.usuario_id = $2`,
      [hoje, usuarioId],
    );
    const l = r.rows[0];
    if (!l) return null;
    const v = await c.query(
      `SELECT id, to_char(data, 'YYYY-MM-DD') AS data, categoria, estado, criado_em
         FROM servicos.agendamentos_food_truck WHERE agendado_por = $1 ORDER BY data DESC, criado_em DESC LIMIT 200`,
      [usuarioId],
    );
    const q = await c.query(
      `SELECT to_char(data, 'YYYY-MM-DD') AS data, categoria, estado, protocolo
         FROM servicos.fila_espera_food_truck WHERE usuario_id = $1 AND estado IN ('aguardando','convocada') AND data >= $2::date
        ORDER BY data, criado_em`,
      [usuarioId, hoje],
    );
    const visitas = v.rows.map((x) => ({
      id: x.id as string, data: x.data as string, categoria: x.categoria as CategoriaFoodTruck, estado: x.estado as string,
      solicitadoEm: (x.criado_em as Date).toISOString(),
    }));
    return {
      usuarioId: l.usuario_id as string,
      nome: l.nome as string,
      categoria: l.tipo_comida as CategoriaFoodTruck,
      responsavel: (l.responsavel_nome as string | null) ?? null,
      whatsapp: l.whatsapp as string,
      email: (l.email as string | null) ?? null,
      placa: (l.placa as string | null) ?? null,
      temDocumento: Boolean(l.tem_documento),
      cadastroCompleto: Boolean(l.completo),
      operacional: l.operacional as SituacaoOperacional,
      bloqueadoAte: (l.bloqueado_ate as string | null) ?? null,
      proximaVisita: visitas.filter((x) => (x.estado === 'agendada' || x.estado === 'confirmada') && x.data >= hoje).map((x) => x.data).sort()[0] ?? null,
      visitasRealizadas: visitas.filter((x) => x.estado === 'confirmada' && x.data < hoje).length,
      descricao: l.descricao as string,
      cardapioUrl: (l.cardapio_url as string | null) ?? null,
      endereco: podeDadosPessoais ? ((l.endereco as string | null) ?? null) : null,
      veiculo: { tipo: l.tipo_veiculo ?? null, marca: l.marca_veiculo ?? null, modelo: l.modelo_veiculo ?? null, cor: l.cor_veiculo ?? null },
      documentoNome: (l.documento_nome as string | null) ?? null,
      documentoTipo: (l.documento_tipo as string | null) ?? null,
      regulamentoAceitoEm: l.regulamento_aceito_em ? (l.regulamento_aceito_em as Date).toISOString() : null,
      regulamentoPendente: Boolean(l.regulamento_pendente),
      atualizadoEm: (l.atualizado_em as Date).toISOString(),
      bloqueiosAplicados: Number(l.bloqueios_aplicados),
      faltasRegistradas: visitas.filter((x) => x.estado === 'falta').length,
      situacaoCadastro: l.situacao_cadastro,
      motivoCorrecao: l.motivo_correcao ?? null,
      analisadoEm: l.analisado_em ? (l.analisado_em as Date).toISOString() : null,
      visitas,
      filaAtiva: q.rows.map((x) => ({ data: x.data, categoria: x.categoria, estado: x.estado, protocolo: x.protocolo ?? null })),
    };
  });
}
