import type pg from 'pg';
import { urlCardapioPdf } from './food_truck_cardapio';
import { comOrganizacao } from '../nucleo/db';
import { exigir, permissoesEfetivas, type Contexto } from '../autorizacao/permissoes';
import type { CategoriaFoodTruck } from './food_truck';
import type { DadosComerciais, TipoAlimento } from './food_truck_ficha';
import { ErroValidacao } from '../nucleo/erros';
import { registrar } from '../auditoria/registro';
import { criarUsuario } from '../identidade/servico';
import { gerarSenhaTemporaria } from '../identidade/senha_temporaria';

/**
 * Fornecedores (fichas de Food Truck) para a Administração, com food_truck.gerenciar.
 * As situações são derivadas dos dados existentes; nenhuma regra nova é criada:
 * - cadastral: completo quando responsável, CPF, endereço, placa e documento estão preenchidos;
 * - documental: pendente quando não há documento enviado;
 * - operacional: bloqueado (bloqueado_ate no futuro) ou liberado.
 */
export type SituacaoOperacional = 'liberado' | 'bloqueado';

export type FiltrosFornecedores = {
  busca?: string;
  categoria?: CategoriaFoodTruck;
  tipoAlimento?: TipoAlimento | 'nao_classificado';
  cadastro?: 'completo' | 'incompleto';
  documento?: 'pendente' | 'enviado';
  operacional?: SituacaoOperacional;
  analise?: 'em_analise' | 'aprovado' | 'correcao';
  /** Só quem ainda está com o endereço provisório e, por isso, não consegue entrar. */
  semEmail?: boolean;
  atividade?: 'ativo' | 'inativo';
};

export type FornecedorResumo = {
  usuarioId: string;
  nome: string;
  categoria: CategoriaFoodTruck;
  tiposAlimento: TipoAlimento[];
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
  /** Agendou nos últimos 90 dias (ou foi cadastrado há menos de 90 dias e nunca agendou). */
  ativo: boolean;
};

const SITUACAO_SQL = `CASE WHEN f.bloqueado_ate IS NOT NULL AND f.bloqueado_ate >= $1::date THEN 'bloqueado' ELSE 'liberado' END`;
/** Dias sem agendamento para o fornecedor ficar inativo (só etiqueta; volta a ativo ao agendar). */
export const DIAS_INATIVIDADE_FT = 90;
/**
 * Ativo: tem visita marcada ou realizada de (hoje - 90 dias) em diante. Quem nunca agendou conta da data do cadastro da conta.
 * Usa $1 = hoje.
 */
export const ATIVO_SQL = `(EXISTS (SELECT 1 FROM servicos.agendamentos_food_truck a
                   WHERE a.agendado_por = f.usuario_id AND a.estado IN ('agendada','confirmada') AND a.data >= $1::date - ${DIAS_INATIVIDADE_FT})
              OR (NOT EXISTS (SELECT 1 FROM servicos.agendamentos_food_truck a
                   WHERE a.agendado_por = f.usuario_id AND a.estado IN ('agendada','confirmada'))
                  AND (SELECT u.criado_em FROM identidade.usuarios u WHERE u.id = f.usuario_id) >= $1::date - ${DIAS_INATIVIDADE_FT}))`;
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
    if (filtros.tipoAlimento === 'nao_classificado') cond.push('cardinality(f.tipos_alimento) = 0');
    else if (filtros.tipoAlimento) { args.push(filtros.tipoAlimento); cond.push(`$${args.length} = ANY(f.tipos_alimento)`); }
    if (filtros.cadastro) cond.push(filtros.cadastro === 'completo' ? COMPLETO_SQL : `NOT ${COMPLETO_SQL}`);
    if (filtros.documento) cond.push(filtros.documento === 'pendente' ? 'f.documento IS NULL' : 'f.documento IS NOT NULL');
    if (filtros.semEmail) cond.push(`EXISTS (SELECT 1 FROM identidade.usuarios u WHERE u.id = f.usuario_id AND (u.email LIKE '%.invalid' OR u.email LIKE 'pendente.%'))`);
    if (filtros.analise) { args.push(filtros.analise); cond.push(`f.situacao_cadastro = $${args.length}`); }
    if (filtros.atividade) cond.push(filtros.atividade === 'ativo' ? ATIVO_SQL : `NOT ${ATIVO_SQL}`);
    if (filtros.operacional) { args.push(filtros.operacional); cond.push(`${SITUACAO_SQL} = $${args.length}`); }
    const r = await c.query(
      `SELECT f.usuario_id, f.nome, f.tipo_comida, f.tipos_alimento, f.responsavel_nome, f.whatsapp, f.placa, f.situacao_cadastro,
              (f.documento IS NOT NULL) AS tem_documento, ${COMPLETO_SQL} AS completo,
              ${SITUACAO_SQL} AS operacional, ${ATIVO_SQL} AS ativo, to_char(f.bloqueado_ate, 'YYYY-MM-DD') AS bloqueado_ate,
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
      tiposAlimento: l.tipos_alimento ?? [],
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
      ativo: Boolean(l.ativo),
    }));
  });
}

export type VisitaDoFornecedor = { id: string; data: string; categoria: CategoriaFoodTruck; estado: string; solicitadoEm: string };

export type FichaFornecedorAdmin = FornecedorResumo & {
  /** E-mail da conta do fornecedor (login). */
  email: string | null;
  descricao: string;
  /** Horário de atendimento escolhido pelo fornecedor (null: faixa da Parametrização). */
  horario: { inicio: string; fim: string } | null;
  cardapioUrl: string | null;
  /** Link público do cardápio em PDF, quando anexado. */
  cardapioPdfUrl: string | null;
  /** Divulgação na Agenda Oficial (mesmos campos da ficha do portal). */
  comercial: DadosComerciais;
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
      `SELECT f.usuario_id, (SELECT u.email FROM identidade.usuarios u WHERE u.id = f.usuario_id) AS email, f.nome, f.tipo_comida, f.tipos_alimento, f.descricao, f.whatsapp, f.cardapio_url, (f.cardapio_pdf_nome IS NOT NULL) AS tem_cardapio_pdf, f.responsavel_nome, f.endereco, f.placa,
              to_char(f.hora_inicio, 'HH24:MI') AS hi, to_char(f.hora_fim, 'HH24:MI') AS hf,
              f.tipo_veiculo, f.marca_veiculo, f.modelo_veiculo, f.cor_veiculo, f.documento_nome, f.documento_tipo,
              (f.documento IS NOT NULL) AS tem_documento, ${COMPLETO_SQL} AS completo,
              ${SITUACAO_SQL} AS operacional, ${ATIVO_SQL} AS ativo, to_char(f.bloqueado_ate, 'YYYY-MM-DD') AS bloqueado_ate,
              f.bloqueios_aplicados, f.regulamento_aceito_em, f.atualizado_em,
              EXISTS (SELECT 1 FROM servicos.regulamentos r WHERE r.organizacao_id = f.organizacao_id AND r.chave = 'food_truck'
                        AND (f.regulamento_aceito_em IS NULL OR f.regulamento_aceito_em < r.atualizado_em)) AS regulamento_pendente,
              f.situacao_cadastro, f.motivo_correcao, f.analisado_em,
              f.especialidade, f.instagram, f.formas_pagamento, f.aceita_encomendas, f.faz_entrega, f.observacao_comercial, f.whatsapp_divulgacao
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
      tiposAlimento: l.tipos_alimento ?? [],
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
      horario: l.hi && l.hf ? { inicio: l.hi as string, fim: l.hf as string } : null,
      cardapioUrl: (l.cardapio_url as string | null) ?? null,
      cardapioPdfUrl: l.tem_cardapio_pdf ? urlCardapioPdf(ctx.organizacaoId, l.usuario_id as string) : null,
      comercial: {
        especialidade: l.especialidade ?? null, instagram: l.instagram ?? null, formasPagamento: (l.formas_pagamento as string[] | null) ?? [],
        aceitaEncomendas: l.aceita_encomendas ?? null, fazEntrega: l.faz_entrega ?? null, observacaoComercial: l.observacao_comercial ?? null,
        whatsappDivulgacao: Boolean(l.whatsapp_divulgacao),
      },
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
      ativo: Boolean(l.ativo),
      motivoCorrecao: l.motivo_correcao ?? null,
      analisadoEm: l.analisado_em ? (l.analisado_em as Date).toISOString() : null,
      visitas,
      filaAtiva: q.rows.map((x) => ({ data: x.data, categoria: x.categoria, estado: x.estado, protocolo: x.protocolo ?? null })),
    };
  });
}

/**
 * Cadastro de fornecedor pela Administração (food_truck.gerenciar). Atribui só o papel fixo food_truck.
 * Cria a conta (sem senha utilizável; a senha temporária é gerada depois, na ficha),
 * o vínculo com o papel food_truck e a ficha mínima, que entra "em análise".
 * O fornecedor completa CPF, endereço, veículo e documento pelo portal.
 */
export async function cadastrarFornecedorAdmin(
  pool: pg.Pool,
  ctx: Contexto,
  p: { nome: string; categoria: string; email: string; whatsapp: string; responsavel?: string; descricao?: string },
): Promise<string> {
  const nome = p.nome.trim();
  const email = p.email.trim().toLowerCase();
  const whatsapp = p.whatsapp.replace(/\D/g, '');
  const responsavel = p.responsavel?.trim() || null;
  const descricao = (p.descricao?.trim() || nome).slice(0, 500);
  if (nome.length < 2 || nome.length > 200) throw new ErroValidacao('Informe o nome fantasia.');
  if (!['salgado', 'doce', 'livre'].includes(p.categoria)) throw new ErroValidacao('Escolha a categoria.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 200) throw new ErroValidacao('Informe um e-mail válido.');
  if (!/^[0-9]{10,15}$/.test(whatsapp)) throw new ErroValidacao('Informe o WhatsApp com DDD.');
  if (responsavel && responsavel.length > 200) throw new ErroValidacao('Nome do responsável muito longo.');

  await comOrganizacao(pool, ctx.organizacaoId, (c) => exigir(c, ctx, 'food_truck.gerenciar'));
  let usuarioId = (await pool.query('SELECT id FROM identidade.usuarios WHERE email = $1', [email])).rows[0]?.id as string | undefined;
  if (!usuarioId) usuarioId = await criarUsuario(pool, { email, nome: (responsavel ?? nome).slice(0, 120), senha: gerarSenhaTemporaria(24) });
  const id = usuarioId;
  // Vínculo (só o papel fixo food_truck) e ficha na mesma transação, com a auditoria.
  await comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await c.query("SELECT set_config('app.food_truck_notificacao', 'administracao', true)");
    await exigir(c, ctx, 'food_truck.gerenciar');
    const vinculo = (await c.query('SELECT id, excluido_em FROM identidade.participacoes WHERE organizacao_id = $1 AND usuario_id = $2', [ctx.organizacaoId, id])).rows[0];
    if (vinculo && !vinculo.excluido_em) throw new ErroValidacao('Este e-mail já está cadastrado na organização.');
    let participacaoId: string;
    if (vinculo) {
      participacaoId = vinculo.id;
      await c.query('UPDATE identidade.participacoes SET ativo = true, excluido_em = NULL WHERE organizacao_id = $1 AND id = $2', [ctx.organizacaoId, participacaoId]);
      await c.query('DELETE FROM identidade.participacao_papeis WHERE organizacao_id = $1 AND participacao_id = $2', [ctx.organizacaoId, participacaoId]);
    } else {
      participacaoId = (await c.query('INSERT INTO identidade.participacoes (organizacao_id, usuario_id) VALUES ($1, $2) RETURNING id', [ctx.organizacaoId, id])).rows[0].id;
    }
    const papel = (await c.query("SELECT id FROM identidade.papeis WHERE codigo = 'food_truck'")).rows[0];
    if (!papel) throw new ErroValidacao('Papel de fornecedor inexistente.');
    await c.query('INSERT INTO identidade.participacao_papeis (organizacao_id, participacao_id, papel_id) VALUES ($1, $2, $3)', [ctx.organizacaoId, participacaoId, papel.id]);
    await c.query(
      `INSERT INTO servicos.fichas_food_truck (organizacao_id, usuario_id, nome, tipo_comida, descricao, whatsapp, responsavel_nome, situacao_cadastro)
       VALUES ($1, $2, $3, $4, $5, $6, $7, 'em_analise')
       ON CONFLICT (organizacao_id, usuario_id) DO NOTHING`,
      [ctx.organizacaoId, id, nome, p.categoria, descricao, whatsapp, responsavel],
    );
    await registrar(c, { organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId, acao: 'fornecedor_food_truck_cadastrado', alvoTipo: 'pessoa', alvoId: id, dados: { nome, categoria: p.categoria, participacaoId } });
  });
  return id;
}

/**
 * Exclui um fornecedor sem histórico (nenhuma visita, fila ou vaga fixa). Exige food_truck.gerenciar.
 * Apaga a ficha e encerra o vínculo com a organização (o login deixa de valer aqui). Auditado na mesma transação.
 */
export async function excluirFornecedorAdmin(pool: pg.Pool, ctx: Contexto, usuarioId: string): Promise<void> {
  await comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'food_truck.gerenciar');
    const ficha = (await c.query('SELECT nome FROM servicos.fichas_food_truck WHERE organizacao_id = $1 AND usuario_id = $2', [ctx.organizacaoId, usuarioId])).rows[0];
    if (!ficha) throw new ErroValidacao('Fornecedor não encontrado.');
    if (usuarioId === ctx.usuarioId) throw new ErroValidacao('Você não pode excluir o seu próprio cadastro.');
    const uso = (await c.query(
      `SELECT (SELECT count(*) FROM servicos.agendamentos_food_truck WHERE organizacao_id = $1 AND agendado_por = $2)
            + (SELECT count(*) FROM servicos.fila_espera_food_truck WHERE organizacao_id = $1 AND usuario_id = $2)
            + (SELECT count(*) FROM servicos.vagas_fixas_food_truck WHERE organizacao_id = $1 AND usuario_id = $2) AS n`,
      [ctx.organizacaoId, usuarioId],
    )).rows[0];
    if (Number(uso.n) > 0) throw new ErroValidacao('Este fornecedor tem histórico (visitas, fila ou vaga fixa) e não pode ser excluído.');
    await c.query('DELETE FROM servicos.fichas_food_truck WHERE organizacao_id = $1 AND usuario_id = $2', [ctx.organizacaoId, usuarioId]);
    await c.query('UPDATE identidade.participacoes SET ativo = false, excluido_em = now() WHERE organizacao_id = $1 AND usuario_id = $2 AND excluido_em IS NULL', [ctx.organizacaoId, usuarioId]);
    await registrar(c, { organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId, acao: 'fornecedor_food_truck_excluido', alvoTipo: 'pessoa', alvoId: usuarioId, dados: { nome: ficha.nome } });
  });
}
