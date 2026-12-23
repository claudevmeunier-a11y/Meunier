import type pg from 'pg';
import { comOrganizacao } from '../nucleo/db';
import { ErroValidacao } from '../nucleo/erros';
import { registrar } from '../auditoria/registro';
import { exigir, type Contexto } from '../autorizacao/permissoes';

export const CATEGORIAS_RESTAURANTE = {
  musica_ao_vivo: 'Música ao vivo',
  almoco_especial: 'Almoço especial',
  jantar_tematico: 'Jantar temático',
  happy_hour: 'Happy hour',
  evento_gastronomico: 'Evento gastronômico',
  data_comemorativa: 'Data comemorativa',
  outros: 'Outros',
} as const;
export type CategoriaRestaurante = keyof typeof CATEGORIAS_RESTAURANTE;

export type FichaRestaurante = {
  nomeFantasia: string;
  razaoSocial: string;
  cnpj: string;
  responsavelNome: string;
  telefone: string | null;
  whatsapp: string;
  email: string | null;
  horarioFuncionamento: string | null;
};

export type EventoRestaurante = {
  id: string;
  titulo: string;
  categoria: CategoriaRestaurante;
  descricao: string | null;
  data: string;
  horaInicio: string;
  horaFim: string;
  localEvento: string | null;
  atracao: string | null;
  cardapio: string | null;
  valorPessoa: number | null;
  precisaReserva: boolean;
  contatoReserva: string | null;
  observacoes: string | null;
  estado: 'rascunho' | 'publicado' | 'cancelado';
};

const texto = (v: FormDataEntryValue | null) => String(v ?? '').trim();
const opcional = (v: FormDataEntryValue | null) => (texto(v) === '' ? null : texto(v));

/** Lê os campos do formulário de cadastro do restaurante e valida o formato. */
export function dadosFichaDoFormulario(fd: FormData): FichaRestaurante {
  const f: FichaRestaurante = {
    nomeFantasia: texto(fd.get('nomeFantasia')),
    razaoSocial: texto(fd.get('razaoSocial')),
    cnpj: texto(fd.get('cnpj')).replace(/\D/g, ''),
    responsavelNome: texto(fd.get('responsavelNome')),
    telefone: opcional(fd.get('telefone'))?.replace(/\D/g, '') ?? null,
    whatsapp: texto(fd.get('whatsapp')).replace(/\D/g, ''),
    email: opcional(fd.get('email')),
    horarioFuncionamento: opcional(fd.get('horarioFuncionamento')),
  };
  if (!f.nomeFantasia || !f.razaoSocial || !f.responsavelNome) throw new ErroValidacao('Preencha nome fantasia, razão social e responsável.');
  if (!/^\d{14}$/.test(f.cnpj)) throw new ErroValidacao('O CNPJ deve ter 14 números.');
  if (!/^\d{10,15}$/.test(f.whatsapp)) throw new ErroValidacao('Informe o WhatsApp com DDD, só números.');
  if (f.telefone !== null && !/^\d{10,15}$/.test(f.telefone)) throw new ErroValidacao('Telefone inválido.');
  return f;
}

export async function lerFichaRestaurante(pool: pg.Pool, organizacaoId: string, usuarioId: string): Promise<FichaRestaurante | null> {
  const r = await comOrganizacao(pool, organizacaoId, (c) =>
    c.query(
      `SELECT nome_fantasia, razao_social, cnpj, responsavel_nome, telefone, whatsapp, email, horario_funcionamento
         FROM servicos.fichas_restaurante WHERE organizacao_id = $1 AND usuario_id = $2`,
      [organizacaoId, usuarioId],
    ),
  );
  const l = r.rows[0];
  if (!l) return null;
  return {
    nomeFantasia: l.nome_fantasia, razaoSocial: l.razao_social, cnpj: l.cnpj, responsavelNome: l.responsavel_nome,
    telefone: l.telefone ?? null, whatsapp: l.whatsapp, email: l.email ?? null, horarioFuncionamento: l.horario_funcionamento ?? null,
  };
}

export async function salvarFichaRestaurante(pool: pg.Pool, ctx: Contexto, f: FichaRestaurante): Promise<void> {
  await comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'restaurante.gerenciar');
    await c.query(
      `INSERT INTO servicos.fichas_restaurante (organizacao_id, usuario_id, nome_fantasia, razao_social, cnpj, responsavel_nome, telefone, whatsapp, email, horario_funcionamento)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       ON CONFLICT (organizacao_id, usuario_id) DO UPDATE SET
         nome_fantasia = EXCLUDED.nome_fantasia, razao_social = EXCLUDED.razao_social, cnpj = EXCLUDED.cnpj,
         responsavel_nome = EXCLUDED.responsavel_nome, telefone = EXCLUDED.telefone, whatsapp = EXCLUDED.whatsapp,
         email = EXCLUDED.email, horario_funcionamento = EXCLUDED.horario_funcionamento, atualizado_em = now()`,
      [ctx.organizacaoId, ctx.usuarioId, f.nomeFantasia, f.razaoSocial, f.cnpj, f.responsavelNome, f.telefone, f.whatsapp, f.email, f.horarioFuncionamento],
    );
    await registrar(c, { organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId, acao: 'ficha_restaurante_salva', alvoTipo: 'pessoa', alvoId: ctx.usuarioId, dados: {} });
  });
}

export type DadosEvento = Omit<EventoRestaurante, 'id' | 'estado'>;

/** Lê o formulário de evento. Só valida formato; a publicação não existe nesta fase. */
export function dadosEventoDoFormulario(fd: FormData): DadosEvento {
  const categoria = texto(fd.get('categoria')) as CategoriaRestaurante;
  if (!(categoria in CATEGORIAS_RESTAURANTE)) throw new ErroValidacao('Escolha uma categoria.');
  const horaInicio = texto(fd.get('horaInicio'));
  const horaFim = texto(fd.get('horaFim'));
  const data = texto(fd.get('data'));
  const titulo = texto(fd.get('titulo'));
  if (!titulo) throw new ErroValidacao('Informe o título do evento.');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) throw new ErroValidacao('Informe a data do evento.');
  if (!/^\d{2}:\d{2}$/.test(horaInicio) || !/^\d{2}:\d{2}$/.test(horaFim) || horaFim <= horaInicio) {
    throw new ErroValidacao('O horário de término deve ser depois do início.');
  }
  const valor = opcional(fd.get('valorPessoa'));
  const valorNumero = valor === null ? null : Number(valor.replace(',', '.'));
  if (valorNumero !== null && (!Number.isFinite(valorNumero) || valorNumero < 0)) throw new ErroValidacao('Valor por pessoa inválido.');
  return {
    titulo, categoria, descricao: opcional(fd.get('descricao')), data, horaInicio, horaFim,
    localEvento: opcional(fd.get('localEvento')), atracao: opcional(fd.get('atracao')), cardapio: opcional(fd.get('cardapio')),
    valorPessoa: valorNumero, precisaReserva: fd.get('precisaReserva') === 'on',
    contatoReserva: opcional(fd.get('contatoReserva')), observacoes: opcional(fd.get('observacoes')),
  };
}

export async function salvarRascunhoEvento(pool: pg.Pool, ctx: Contexto, e: DadosEvento): Promise<string> {
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'restaurante.gerenciar');
    const r = await c.query(
      `INSERT INTO servicos.eventos_restaurante (organizacao_id, usuario_id, titulo, categoria, descricao, data, hora_inicio, hora_fim,
         local_evento, atracao, cardapio, valor_pessoa, precisa_reserva, contato_reserva, observacoes)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15) RETURNING id`,
      [ctx.organizacaoId, ctx.usuarioId, e.titulo, e.categoria, e.descricao, e.data, e.horaInicio, e.horaFim,
        e.localEvento, e.atracao, e.cardapio, e.valorPessoa, e.precisaReserva, e.contatoReserva, e.observacoes],
    );
    const id = r.rows[0].id as string;
    await registrar(c, { organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId, acao: 'evento_restaurante_rascunho_criado', alvoTipo: 'evento_restaurante', alvoId: id, dados: {} });
    return id;
  });
}

export async function listarEventosRestaurante(pool: pg.Pool, organizacaoId: string): Promise<EventoRestaurante[]> {
  const r = await comOrganizacao(pool, organizacaoId, (c) =>
    c.query(
      `SELECT id, titulo, categoria, descricao, to_char(data, 'YYYY-MM-DD') AS data, to_char(hora_inicio, 'HH24:MI') AS hora_inicio,
              to_char(hora_fim, 'HH24:MI') AS hora_fim, local_evento, atracao, cardapio, valor_pessoa, precisa_reserva, contato_reserva, observacoes, estado
         FROM servicos.eventos_restaurante WHERE organizacao_id = $1 ORDER BY data, hora_inicio`,
      [organizacaoId],
    ),
  );
  return r.rows.map((l) => ({
    id: l.id, titulo: l.titulo, categoria: l.categoria, descricao: l.descricao, data: l.data, horaInicio: l.hora_inicio, horaFim: l.hora_fim,
    localEvento: l.local_evento, atracao: l.atracao, cardapio: l.cardapio, valorPessoa: l.valor_pessoa === null ? null : Number(l.valor_pessoa),
    precisaReserva: l.precisa_reserva, contatoReserva: l.contato_reserva, observacoes: l.observacoes, estado: l.estado,
  }));
}

/** Ficha de um evento do restaurante (para visualizar a divulgação). */
export async function lerEventoRestaurante(pool: pg.Pool, organizacaoId: string, id: string): Promise<EventoRestaurante | null> {
  const lista = await listarEventosRestaurante(pool, organizacaoId);
  return lista.find((e) => e.id === id) ?? null;
}

/** Texto da divulgação na agenda central: horário, local, atração, cardápio, valor e reserva. */
export function textoDivulgacao(e: DadosEvento): string {
  const linhas: string[] = [];
  if (e.descricao) linhas.push(e.descricao);
  linhas.push(`Horário: ${e.horaInicio} às ${e.horaFim}`);
  if (e.localEvento) linhas.push(`Local: ${e.localEvento}`);
  if (e.atracao) linhas.push(`Atração: ${e.atracao}`);
  if (e.cardapio) linhas.push(`Cardápio especial: ${e.cardapio}`);
  if (e.valorPessoa !== null) linhas.push(`Valor por pessoa: R$ ${e.valorPessoa.toFixed(2).replace('.', ',')}`);
  if (e.precisaReserva) linhas.push(`Necessária reserva${e.contatoReserva ? `: ${e.contatoReserva}` : ''}`);
  linhas.push(`Restaurante · ${CATEGORIAS_RESTAURANTE[e.categoria]}`);
  return linhas.join('\n').slice(0, 1000);
}

/** Publica um rascunho na agenda central, no calendário Restaurante. Nenhuma aprovação administrativa. */
export async function publicarEventoRestaurante(pool: pg.Pool, ctx: Contexto, id: string): Promise<void> {
  await comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'restaurante.gerenciar');
    const r = await c.query(
      `SELECT titulo, categoria, descricao, to_char(data,'YYYY-MM-DD') AS data, to_char(hora_inicio,'HH24:MI') AS hora_inicio,
              to_char(hora_fim,'HH24:MI') AS hora_fim, local_evento, atracao, cardapio, valor_pessoa, precisa_reserva, contato_reserva, estado
         FROM servicos.eventos_restaurante WHERE organizacao_id = $1 AND id = $2 FOR UPDATE`,
      [ctx.organizacaoId, id],
    );
    const l = r.rows[0];
    if (!l) throw new ErroValidacao('Evento não encontrado.');
    if (l.estado !== 'rascunho') throw new ErroValidacao('Só é possível publicar um rascunho.');
    const d: DadosEvento = {
      titulo: l.titulo, categoria: l.categoria, descricao: l.descricao, data: l.data, horaInicio: l.hora_inicio, horaFim: l.hora_fim,
      localEvento: l.local_evento, atracao: l.atracao, cardapio: l.cardapio, valorPessoa: l.valor_pessoa === null ? null : Number(l.valor_pessoa),
      precisaReserva: l.precisa_reserva, contatoReserva: l.contato_reserva, observacoes: null,
    };
    const ins = await c.query(
      `INSERT INTO servicos.eventos_associacao (organizacao_id, titulo, tipo, data, descricao, criado_por, agenda)
       VALUES ($1, $2, 'outro', $3, $4, $5, 'restaurante') RETURNING id`,
      [ctx.organizacaoId, d.titulo, d.data, textoDivulgacao(d), ctx.usuarioId],
    );
    const agendaId = ins.rows[0].id as string;
    await c.query(
      `UPDATE servicos.eventos_restaurante SET estado = 'publicado', evento_associacao_id = $3, publicado_em = now(), atualizado_em = now()
        WHERE organizacao_id = $1 AND id = $2`,
      [ctx.organizacaoId, id, agendaId],
    );
    await registrar(c, { organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId, acao: 'evento_restaurante_publicado', alvoTipo: 'evento_restaurante', alvoId: id, dados: { agenda: agendaId } });
  });
}

/** Cancela um evento. Se estava publicado, some da agenda (o registro é mantido). */
export async function cancelarEventoRestaurante(pool: pg.Pool, ctx: Contexto, id: string): Promise<void> {
  await comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'restaurante.gerenciar');
    const r = await c.query(
      `SELECT estado, evento_associacao_id FROM servicos.eventos_restaurante WHERE organizacao_id = $1 AND id = $2 FOR UPDATE`,
      [ctx.organizacaoId, id],
    );
    const l = r.rows[0];
    if (!l) throw new ErroValidacao('Evento não encontrado.');
    if (l.estado === 'cancelado') throw new ErroValidacao('Este evento já foi cancelado.');
    if (l.estado === 'publicado' && l.evento_associacao_id) {
      await c.query(
        `UPDATE servicos.eventos_associacao SET cancelado_em = now() WHERE organizacao_id = $1 AND id = $2 AND agenda = 'restaurante'`,
        [ctx.organizacaoId, l.evento_associacao_id],
      );
    }
    await c.query(
      `UPDATE servicos.eventos_restaurante SET estado = 'cancelado', cancelado_em = now(), atualizado_em = now() WHERE organizacao_id = $1 AND id = $2`,
      [ctx.organizacaoId, id],
    );
    await registrar(c, { organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId, acao: 'evento_restaurante_cancelado', alvoTipo: 'evento_restaurante', alvoId: id, dados: { estadoAnterior: l.estado } });
  });
}

/** Copia um evento anterior como novo rascunho. Não publica nada. */
export async function duplicarEventoRestaurante(pool: pg.Pool, ctx: Contexto, id: string): Promise<string> {
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'restaurante.gerenciar');
    const r = await c.query(
      `INSERT INTO servicos.eventos_restaurante (organizacao_id, usuario_id, titulo, categoria, descricao, data, hora_inicio, hora_fim,
         local_evento, atracao, cardapio, valor_pessoa, precisa_reserva, contato_reserva, observacoes)
       SELECT organizacao_id, $3, titulo, categoria, descricao, data, hora_inicio, hora_fim,
              local_evento, atracao, cardapio, valor_pessoa, precisa_reserva, contato_reserva, observacoes
         FROM servicos.eventos_restaurante WHERE organizacao_id = $1 AND id = $2
       RETURNING id`,
      [ctx.organizacaoId, id, ctx.usuarioId],
    );
    if (!r.rows[0]) throw new ErroValidacao('Evento não encontrado.');
    const novo = r.rows[0].id as string;
    await registrar(c, { organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId, acao: 'evento_restaurante_duplicado', alvoTipo: 'evento_restaurante', alvoId: novo, dados: { origem: id } });
    return novo;
  });
}

/** Primeira gravação real da ficha, registrada em auditoria; nunca usa a última edição como data de cadastro. */
export async function primeiroCadastroRestaurante(pool: pg.Pool, ctx: Contexto): Promise<string | null> {
  return comOrganizacao(pool, ctx.organizacaoId, async c => {
    await exigir(c, ctx, 'restaurante.gerenciar');
    const r = await c.query(`SELECT to_char(min(criado_em) AT TIME ZONE 'America/Sao_Paulo','YYYY-MM-DD') AS data
      FROM auditoria.eventos WHERE organizacao_id=$1 AND alvo_id=$2 AND acao='ficha_restaurante_salva'`, [ctx.organizacaoId, ctx.usuarioId]);
    return r.rows[0]?.data ?? null;
  });
}
