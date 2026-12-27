import type pg from 'pg';
import { exigirCadastroAprovado } from './food_truck_aprovacao';
import { exigirRegulamentoAceito } from './regulamentos';
import { comOrganizacao } from '../nucleo/db';
import { ErroValidacao } from '../nucleo/erros';
import { randomBytes } from 'node:crypto';
import { EMOJI_CATEGORIA, categoriaValida, conferirJanelaAgendamento, conferirLimitesDaPessoa, tipoPrincipalOcupadoSQL, type CategoriaFoodTruck } from './food_truck';
import { fornecedorEspecialSQL } from './food_truck_especiais';
import { ocupacaoFoodTruck, vagasRestantes } from './food_truck_ocupacao';
import { exigir } from '../autorizacao/permissoes';
import { registrar } from '../auditoria/registro';
import { comVisual } from './email_visual';
import { regrasDoLembrete, type DadosLembrete } from './email_lembrete';
import { linksDaVisita } from './food_truck_link_email';
import { regrasOficiaisAtivas, somarDias } from './food_truck_janela';
import { lerParametros, textoHorario, textoRegraFaltas } from './food_truck_parametros';
import { cancelaVisitasMarcadas, mesesDeBloqueio, somarMeses } from './food_truck_faltas';
import { urlPublica } from '../site/url_publica';

export type Aviso = { para: string; assunto: string; texto: string; html?: string; acoes?: { confirmar: string; cancelar: string }; lembrete?: DadosLembrete };
export type Envio = (aviso: Aviso) => Promise<void>;

/** Regras de horário, em Brasília (UTC-3, sem horário de verão). */
export const HORA_LEMBRETE = 10;
export const MINUTOS_PRAZO_CONVOCACAO = 60;

/** Confirmação e cancelamento valem até a hora limite (Parametrização) do dia da visita. */
export function prazoAberto(dataVisita: string, agora: Date, horaLimite: number): boolean {
  const { data, hora } = horaLocal(agora);
  return dataVisita > data || (dataVisita === data && hora < horaLimite);
}

/** O portal oferece a confirmação de presença da véspera até a hora limite do dia da visita. */
export function podeConfirmarPresenca(dataVisita: string, estado: string, agora: Date, horaLimite: number): boolean {
  const amanha = horaLocal(new Date(agora.getTime() + 24 * 60 * 60 * 1000)).data;
  return estado === 'agendada' && dataVisita <= amanha && prazoAberto(dataVisita, agora, horaLimite);
}

/** Data (YYYY-MM-DD) e hora decimal, em Brasília. */
export function horaLocal(agora: Date): { data: string; hora: number } {
  const local = new Date(agora.getTime() - 3 * 60 * 60 * 1000);
  return { data: local.toISOString().slice(0, 10), hora: local.getUTCHours() + local.getUTCMinutes() / 60 };
}

export type ConfigFila = {
  ativa: boolean;
  maxPorFila: number | null;
  prazoMinutos: number;
  antecedenciaHoras: number;
  horarioLimite: string | null;
  canalEmail: boolean;
};

/** Valores padrão provisórios, até aprovação administrativa. */
export const CONFIG_FILA_PADRAO: ConfigFila = { ativa: true, maxPorFila: null, prazoMinutos: MINUTOS_PRAZO_CONVOCACAO, antecedenciaHoras: 0, horarioLimite: null, canalEmail: true };

/** Configuração da fila da organização (padrão quando ainda não foi salva). */
export async function lerConfigFila(c: pg.PoolClient, organizacaoId: string): Promise<ConfigFila> {
  const l = (await c.query(
    `SELECT ativa, max_por_fila, prazo_minutos, antecedencia_horas, to_char(horario_limite, 'HH24:MI') AS horario_limite, canal_email
       FROM servicos.configuracao_fila_food_truck WHERE organizacao_id = $1`,
    [organizacaoId],
  )).rows[0];
  if (!l) return { ...CONFIG_FILA_PADRAO };
  return {
    ativa: l.ativa,
    maxPorFila: l.max_por_fila,
    prazoMinutos: l.prazo_minutos,
    antecedenciaHoras: l.antecedencia_horas,
    horarioLimite: l.horario_limite,
    canalEmail: l.canal_email,
  };
}

/** Trilha de movimentações da fila (somente inclusão). */
export async function registrarMovimento(
  c: pg.PoolClient,
  organizacaoId: string,
  p: { filaId?: string | null; data: string; categoria: string; tipo: string; detalhe?: string | null; usuarioId?: string | null },
): Promise<void> {
  await c.query(
    `INSERT INTO servicos.movimentos_fila_food_truck (organizacao_id, fila_id, data, categoria, tipo, detalhe, usuario_id)
     VALUES ($1, $2, $3, $4, $5, $6, $7)`,
    [organizacaoId, p.filaId ?? null, p.data, p.categoria, p.tipo, p.detalhe ?? null, p.usuarioId ?? null],
  );
}

/** Lembrete do dia da visita (10h). Usado pela rotina e pelo e-mail de teste da Parametrização. */
/** Data por extenso para o e-mail: "Hoje, 19 de dezembro de 2026". */
function dataHoje(data: string): string {
  return `Hoje, ${new Date(`${data}T12:00:00Z`).toLocaleDateString('pt-BR', { timeZone: 'UTC', day: 'numeric', month: 'long', year: 'numeric' })}`;
}

export function avisoLembrete(
  para: string, nome: string, horario: string,
  par: { horaLimite: number } & Parameters<typeof textoRegraFaltas>[0],
  acoes?: { confirmar: string; cancelar: string; foto?: string },
  extra: { data?: string; temFoto?: boolean; teste?: boolean; situacao?: string | null } = {},
): Aviso {
  const limite = `${par.horaLimite}h`;
  const data = extra.data ?? horaLocal(new Date()).data;
  return {
    para,
    assunto: 'Confirme sua visita de hoje',
    acoes: acoes ? { confirmar: acoes.confirmar, cancelar: acoes.cancelar } : undefined,
    lembrete: {
      nome, dataTexto: dataHoje(data), horario, horaLimite: par.horaLimite, regras: regrasDoLembrete(par),
      fotoUrl: extra.temFoto && acoes?.foto ? acoes.foto : null,
      acoes: acoes ? { confirmar: acoes.confirmar, cancelar: acoes.cancelar } : null,
      portal: linkPortal(), situacao: extra.situacao ?? null, teste: Boolean(extra.teste),
    },
    texto: [
      `Hoje há visita do seu Food Truck (${nome}), das ${horario}.`,
      ...(acoes ? [`Confirmar presença: ${acoes.confirmar}`, `Cancelar visita: ${acoes.cancelar}`, ''] : []),
      `Prazo para confirmação ou cancelamento: até as ${limite} de hoje.`,
      `Portal do Food Truck: ${linkPortal()}`,
      '',
      'Orientações e regras:',
      ...regrasDoLembrete(par).map((r) => `- ${r}`),
    ].join('\n'),
  };
}

/**
 * E-mail de teste do lembrete, pelo mesmo canal dos avisos reais (remetente da configuração do sistema).
 * Exige food_truck.gerenciar. Não cria nem altera agendamentos. Auditado.
 */
export async function enviarEmailTesteFoodTruck(pool: pg.Pool, ctx: { organizacaoId: string; usuarioId: string }, para: string, enviar: Envio): Promise<void> {
  const email = para.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 200) throw new ErroValidacao('Informe um e-mail válido.');
  const par = await comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'food_truck.gerenciar');
    const p = await lerParametros(c, ctx.organizacaoId);
    await registrar(c, { organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId, acao: 'food_truck.email_teste', alvoTipo: 'organizacao', alvoId: ctx.organizacaoId, dados: { para: email } });
    return p;
  });
  // Se o destinatário for fornecedor com visita ainda não confirmada hoje, o teste leva os botões reais dessa visita.
  const hoje = horaLocal(new Date()).data;
  const visita = await comOrganizacao(pool, ctx.organizacaoId, async (c) => (await c.query(
    `SELECT a.id, coalesce(f.nome, a.nome) AS nome, to_char(coalesce(a.hora_inicio, f.hora_inicio), 'HH24:MI') AS hi, to_char(coalesce(a.hora_fim, f.hora_fim), 'HH24:MI') AS hf,
            u.foto_perfil IS NOT NULL AS tem_foto
       FROM servicos.agendamentos_food_truck a
       JOIN identidade.usuarios u ON u.id = a.agendado_por
       LEFT JOIN servicos.fichas_food_truck f ON f.organizacao_id = a.organizacao_id AND f.usuario_id = a.agendado_por
      WHERE a.organizacao_id = $1 AND lower(u.email) = $2 AND a.data = $3 AND a.estado = 'agendada'
      ORDER BY a.criado_em LIMIT 1`,
    [ctx.organizacaoId, email, hoje],
  )).rows[0]);
  const aviso = visita
    ? avisoLembrete(email, visita.nome, visita.hi && visita.hf ? `${visita.hi} às ${visita.hf}` : textoHorario(par), par, linksSeguros(ctx.organizacaoId, visita.id, hoje, par.horaLimite), { data: hoje, temFoto: Boolean(visita.tem_foto), teste: true, situacao: 'Aguardando confirmação' })
    : avisoLembrete(email, 'Food Truck de teste', textoHorario(par), par, undefined, { data: hoje, teste: true });
  await enviar(comVisual({ ...aviso, assunto: `[TESTE] ${aviso.assunto}`, texto: `Mensagem de teste enviada pela Administração (Parametrização).\n\n${aviso.texto}` }));
}

/** Links de confirmar/cancelar do e-mail; sem a chave configurada, o e-mail segue só com o link do portal. */
function linksSeguros(organizacaoId: string, agendamentoId: string, data: string, horaLimite: number): { confirmar: string; cancelar: string; foto: string } | undefined {
  try { return linksDaVisita(organizacaoId, agendamentoId, data, horaLimite); } catch { return undefined; }
}

const linkPortal = () => `${urlPublica()}/portal/food-truck`;

export type Inscricao = { id: string; protocolo: string; posicao: number };

/** Protocolo individual: FT + data (AAAAMMDD) + 6 caracteres aleatórios. */
function gerarProtocolo(data: string): string {
  return `FT${data.replace(/-/g, '')}-${randomBytes(3).toString('hex').toUpperCase()}`;
}

/**
 * Pessoa entra na fila de espera de uma data e categoria.
 * Regras: cadastro enviado e não bloqueado; sem inscrição ativa na mesma data;
 * sem agendamento próprio na data; só com a categoria lotada.
 * A ordem é por ingresso (criado_em) e, em empate, por id.
 */
export async function entrarNaFila(pool: pg.Pool, organizacaoId: string, p: { usuarioId: string; data: string; categoria: CategoriaFoodTruck }): Promise<Inscricao> {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(p.data)) throw new ErroValidacao('Data inválida');
  if (!categoriaValida(p.categoria)) throw new ErroValidacao('Categoria inválida');
  return comOrganizacao(pool, organizacaoId, async (c) => {
    await c.query('SELECT pg_advisory_xact_lock(hashtext($1))', [`food_truck:${organizacaoId}:${p.data}`]);
    const config = await lerConfigFila(c, organizacaoId);
    if (!config.ativa) throw new ErroValidacao('A fila de espera está desativada no momento.');
    const agoraLocal = horaLocal(new Date());
    if (config.horarioLimite && agoraLocal.data === p.data) {
      const [hh, mm] = config.horarioLimite.split(':').map(Number);
      if (agoraLocal.hora > hh + mm / 60) throw new ErroValidacao(`O horário limite para entrar na fila hoje era ${config.horarioLimite}.`);
    }
    const ficha = (await c.query(
      `SELECT to_char(bloqueado_ate, 'YYYY-MM-DD') AS ate FROM servicos.fichas_food_truck
        WHERE organizacao_id = $1 AND usuario_id = $2`,
      [organizacaoId, p.usuarioId],
    )).rows[0];
    if (!ficha) throw new ErroValidacao('Envie o cadastro do Food Truck antes de entrar na fila.');
    await exigirCadastroAprovado(c, organizacaoId, p.usuarioId);
    await exigirRegulamentoAceito(c, organizacaoId, p.usuarioId);
    if (ficha.ate && ficha.ate >= agoraLocal.data) throw new ErroValidacao(`Seu Food Truck está bloqueado para novos agendamentos até ${dataBr(ficha.ate)}, por faltas.`);
    const jaNaFila = (await c.query(
      `SELECT 1 FROM servicos.fila_espera_food_truck
        WHERE organizacao_id = $1 AND usuario_id = $2 AND data = $3 AND estado IN ('aguardando','convocada')`,
      [organizacaoId, p.usuarioId, p.data],
    )).rowCount;
    if (jaNaFila) throw new ErroValidacao('Você já está na fila de espera desta data.');
    const jaAgendado = (await c.query(
      `SELECT 1 FROM servicos.agendamentos_food_truck
        WHERE organizacao_id = $1 AND agendado_por = $2 AND data = $3 AND estado IN ('agendada','confirmada')`,
      [organizacaoId, p.usuarioId, p.data],
    )).rowCount;
    if (jaAgendado) throw new ErroValidacao('Você já tem visita agendada nesta data.');
    const parametros = await lerParametros(c, organizacaoId);
    await conferirJanelaAgendamento(c, organizacaoId, p.usuarioId, p.data, parametros, agoraLocal.data);
    await conferirLimitesDaPessoa(c, organizacaoId, p.usuarioId, p.data, parametros, { conferirTipoPrincipal: false });
    const ocupadas = (await ocupacaoFoodTruck(c, organizacaoId, p.data, p.data))[p.data];
    if (vagasRestantes(parametros.vagas, ocupadas)[p.categoria] > 0) {
      throw new ErroValidacao('Ainda há vaga disponível nesta categoria. Agende a visita diretamente.');
    }
    if (config.maxPorFila !== null) {
      const aguardando = (await c.query(
        "SELECT count(*)::int AS total FROM servicos.fila_espera_food_truck WHERE organizacao_id = $1 AND data = $2 AND categoria = $3 AND estado = 'aguardando'",
        [organizacaoId, p.data, p.categoria],
      )).rows[0].total as number;
      if (aguardando >= config.maxPorFila) throw new ErroValidacao('Esta fila já atingiu o número máximo de inscritos.');
    }
    const protocolo = gerarProtocolo(p.data);
    const r = await c.query(
      `INSERT INTO servicos.fila_espera_food_truck (organizacao_id, data, categoria, usuario_id, protocolo)
       VALUES ($1, $2, $3, $4, $5) RETURNING id, criado_em::text AS criado`,
      [organizacaoId, p.data, p.categoria, p.usuarioId, protocolo],
    );
    const { id, criado } = r.rows[0] as { id: string; criado: string };
    await registrarMovimento(c, organizacaoId, { filaId: id, data: p.data, categoria: p.categoria, tipo: 'ingresso', detalhe: protocolo, usuarioId: p.usuarioId });
    const posicao = (await c.query(
      `SELECT count(*)::int AS total FROM servicos.fila_espera_food_truck
        WHERE organizacao_id = $1 AND data = $2 AND categoria = $3 AND estado = 'aguardando'
          AND (criado_em, id) <= ($4, $5)`,
      [organizacaoId, p.data, p.categoria, criado, id],
    )).rows[0].total as number;
    return { id, protocolo, posicao };
  });
}

/** Chama a próxima pessoa não bloqueada da fila de uma data e categoria, com 1 hora para confirmar. */
async function convocarProximo(c: pg.PoolClient, organizacaoId: string, data: string, categoria: string, agora: Date, envios: Aviso[]): Promise<void> {
  if (!categoriaValida(categoria)) return;
  await c.query('SELECT pg_advisory_xact_lock(hashtext($1))', [`food_truck:${organizacaoId}:${data}`]);
  const config = await lerConfigFila(c, organizacaoId);
  if (!config.ativa) return;
  // Antecedência limite: a partir de X horas antes do início da visita, a fila não é mais convocada.
  const parametros = await lerParametros(c, organizacaoId);
  const ocupadas = (await ocupacaoFoodTruck(c, organizacaoId, data, data, null, null, agora))[data];
  if (vagasRestantes(parametros.vagas, ocupadas)[categoria] <= 0) return;
  const regrasAtivas = regrasOficiaisAtivas(horaLocal(agora).data, parametros.regrasOficiaisDesde);
  if (regrasAtivas && (data < horaLocal(agora).data || data > somarDias(horaLocal(agora).data,30))) return;
  const { horaInicio } = parametros;
  const inicioVisita = new Date(`${data}T${String(horaInicio).padStart(2, '0')}:00:00-03:00`);
  if ((inicioVisita.getTime() - agora.getTime()) / 3600000 < config.antecedenciaHoras) return;
  const r = await c.query(
    `SELECT f.id, u.email FROM servicos.fila_espera_food_truck f JOIN identidade.usuarios u ON u.id = f.usuario_id
      WHERE f.organizacao_id = $1 AND f.data = $2 AND f.categoria = $3 AND f.estado = 'aguardando'
        AND NOT ${fornecedorEspecialSQL('f.organizacao_id', 'f.usuario_id')}
        AND NOT EXISTS (SELECT 1 FROM servicos.fichas_food_truck x
                         WHERE x.organizacao_id = f.organizacao_id AND x.usuario_id = f.usuario_id AND x.bloqueado_ate >= $4::date)
        AND (NOT $5::boolean OR NOT EXISTS (SELECT 1 FROM servicos.fichas_food_truck x WHERE x.organizacao_id=f.organizacao_id AND x.usuario_id=f.usuario_id AND x.modalidade_agendamento IN ('semanal','quinzenal')))
        AND NOT ${tipoPrincipalOcupadoSQL('f.organizacao_id', 'f.usuario_id', 'f.data')}
      ORDER BY f.criado_em, f.id LIMIT 1 FOR UPDATE OF f`,
    [organizacaoId, data, categoria, horaLocal(agora).data, regrasAtivas],
  );
  const proximo = r.rows[0];
  if (!proximo) return;
  const prazo = new Date(agora.getTime() + config.prazoMinutos * 60 * 1000);
  await c.query(
    `UPDATE servicos.fila_espera_food_truck SET estado = 'convocada', convocada_em = $3, prazo_em = $4 WHERE organizacao_id = $1 AND id = $2`,
    [organizacaoId, proximo.id, agora, prazo],
  );
  await registrarMovimento(c, organizacaoId, { filaId: proximo.id, data, categoria, tipo: 'convocada', detalhe: `prazo ${config.prazoMinutos} min` });
  if (config.canalEmail) {
    envios.push({
      para: proximo.email,
      assunto: `Vaga aberta em ${data}`,
      texto: `Abriu uma vaga para o seu Food Truck em ${data}. Você tem ${config.prazoMinutos} minutos para confirmar no portal: ${linkPortal()}`,
    });
  }
}

/**
 * A vaga Diversos fica vazia em dois de cada três dias, enquanto o salgado lota em quase metade.
 * A 24 horas da visita, se nenhum fornecedor de Diversos a ocupou, ela é oferecida à fila de espera
 * daquela data: primeiro quem é de Diversos, depois salgado e doce por ordem de chegada.
 *
 * O agendamento é direto, não convocação: a 24 horas de distância, um prazo de 30 minutos passaria
 * em branco e a vaga se perderia. Quem é agendado assim pediu aquela data na fila. O e-mail avisa,
 * com destaque, que dá para cancelar sem penalidade — só não aparecer é que vira falta.
 */
async function promoverFilaParaDiversos(c: pg.PoolClient, organizacaoId: string, agora: Date, envios: Aviso[]): Promise<number> {
  const config = await lerConfigFila(c, organizacaoId);
  if (!config.ativa) return 0;
  const parametros = await lerParametros(c, organizacaoId);
  const hoje = horaLocal(agora).data;
  let promovidas = 0;
  const datas = (await c.query(
    `SELECT DISTINCT to_char(data, 'YYYY-MM-DD') AS data FROM servicos.fila_espera_food_truck
      WHERE organizacao_id = $1 AND estado = 'aguardando' AND data >= $2::date AND data <= $2::date + 1
      ORDER BY 1`,
    [organizacaoId, hoje],
  )).rows as { data: string }[];

  for (const { data } of datas) {
    await c.query('SELECT pg_advisory_xact_lock(hashtext($1))', [`food_truck:${organizacaoId}:${data}`]);
    const inicio = new Date(`${data}T${String(parametros.horaInicio).padStart(2, '0')}:00:00-03:00`);
    const horas = (inicio.getTime() - agora.getTime()) / 3600000;
    if (horas > 24 || horas <= 0) continue;
    // No próprio dia, respeita o horário limite da fila: não agenda alguém em cima da hora.
    if (data === hoje && config.horarioLimite && horaLocal(agora).hora > Number(config.horarioLimite.split(':')[0])) continue;
    const ocupadas = (await ocupacaoFoodTruck(c, organizacaoId, data, data, null, null, agora))[data];
    if (vagasRestantes(parametros.vagas, ocupadas).livre <= 0) continue;

    const candidatos = (await c.query(
      `SELECT f.id, f.usuario_id, f.categoria, u.email, coalesce(x.nome, 'Food Truck') AS nome
         FROM servicos.fila_espera_food_truck f
         JOIN identidade.usuarios u ON u.id = f.usuario_id
         LEFT JOIN servicos.fichas_food_truck x ON x.organizacao_id = f.organizacao_id AND x.usuario_id = f.usuario_id
        WHERE f.organizacao_id = $1 AND f.data = $2 AND f.estado = 'aguardando'
          AND NOT ${fornecedorEspecialSQL('f.organizacao_id', 'f.usuario_id')}
          AND NOT EXISTS (SELECT 1 FROM servicos.fichas_food_truck b
                           WHERE b.organizacao_id = f.organizacao_id AND b.usuario_id = f.usuario_id AND b.bloqueado_ate >= $3::date)
          AND NOT ${tipoPrincipalOcupadoSQL('f.organizacao_id', 'f.usuario_id', 'f.data')}
        ORDER BY (f.categoria = 'livre') DESC, f.criado_em, f.id
        LIMIT 10 FOR UPDATE OF f`,
      [organizacaoId, data, hoje],
    )).rows as { id: string; usuario_id: string; categoria: string; email: string; nome: string }[];

    for (const cand of candidatos) {
      try {
        await exigirCadastroAprovado(c, organizacaoId, cand.usuario_id);
        await exigirRegulamentoAceito(c, organizacaoId, cand.usuario_id);
        await conferirLimitesDaPessoa(c, organizacaoId, cand.usuario_id, data, parametros);
      } catch (erro) {
        if (erro instanceof ErroValidacao) continue;
        throw erro;
      }
      await c.query(
        `INSERT INTO servicos.agendamentos_food_truck (organizacao_id, data, categoria, nome, agendado_por, estado, hora_inicio, hora_fim)
         VALUES ($1, $2, 'livre', $3, $4, $5,
                 (SELECT hora_inicio FROM servicos.fichas_food_truck WHERE organizacao_id = $1 AND usuario_id = $4),
                 (SELECT hora_fim FROM servicos.fichas_food_truck WHERE organizacao_id = $1 AND usuario_id = $4))`,
        [organizacaoId, data, cand.nome, cand.usuario_id, data === hoje ? 'confirmada' : 'agendada'],
      );
      await c.query("UPDATE servicos.fila_espera_food_truck SET estado = 'aceita' WHERE organizacao_id = $1 AND id = $2", [organizacaoId, cand.id]);
      await registrarMovimento(c, organizacaoId, {
        filaId: cand.id, data, categoria: cand.categoria, tipo: 'aceita', detalhe: 'vaga Diversos aberta a 24 h, agendamento automático',
      });
      if (config.canalEmail) {
        envios.push({
          para: cand.email,
          assunto: `Você foi agendado em ${dataBr(data)} · Food Truck Golden Park`,
          texto: [
            `Você estava na fila de espera de ${dataBr(data)} e a vaga Diversos ficou livre.`,
            '',
            `Seu Food Truck já está agendado para ${dataBr(data)}, das ${textoHorario(parametros)}. Você saiu da fila de espera.`,
            '',
            'Se não puder vir, cancele pelo portal até o horário limite do dia. Cancelar não gera falta — só não aparecer é que gera.',
            linkPortal(),
          ].join('\n'),
        });
      }
      promovidas++;
      break;
    }
  }
  return promovidas;
}

/**
 * Roda as regras de prazo de uma organização. Chamado de hora em hora, das 10h às 18h (ver food_truck_rotina.ts).
 * - A partir das 10h, lembra o Food Truck da visita do dia (uma vez).
 * - Na hora limite (Parametrização), visita do dia sem confirmação vira falta (sem chamar a fila).
 * - Convocação sem resposta no prazo passa para a próxima pessoa.
 */
export async function processarPrazos(
  pool: pg.Pool,
  organizacaoId: string,
  agora: Date,
  enviar: Envio,
): Promise<{ lembretes: number; liberadas: number; expiradas: number; promovidas: number; eventosParaRemover: string[] }> {
  const { data, hora } = horaLocal(agora);
  const envios: Aviso[] = [];
  const contagem = { lembretes: 0, liberadas: 0, expiradas: 0, promovidas: 0 };
  // Visitas que viraram falta saem da Agenda Oficial: quem chama remove estes eventos.
  const eventosParaRemover: string[] = [];

  await comOrganizacao(pool, organizacaoId, async (c) => {
    const par = await lerParametros(c, organizacaoId);
    const limite = `${par.horaLimite}h`;
    // Antes do início da confirmação de presença (Parametrização), não há lembrete nem falta automática.
    const confirmacaoVale = !par.confirmacaoDesde || data >= par.confirmacaoDesde;
    if (confirmacaoVale && hora >= HORA_LEMBRETE) {
      const r = await c.query(
        `UPDATE servicos.agendamentos_food_truck a SET lembrete_enviado_em = $3
          WHERE a.organizacao_id = $1 AND a.data = $2 AND a.estado = 'agendada' AND a.lembrete_enviado_em IS NULL
            -- vaga fixa só recebe confirmação por e-mail se a administração ligou a opção; senão o fornecedor só cancela se não puder vir
            AND (a.vaga_fixa_id IS NULL OR EXISTS (SELECT 1 FROM servicos.vagas_fixas_food_truck v WHERE v.organizacao_id = a.organizacao_id AND v.id = a.vaga_fixa_id AND v.confirmacao_email))
          RETURNING a.id, a.nome, (SELECT email FROM identidade.usuarios u WHERE u.id = a.agendado_por) AS email,
                    (SELECT u.foto_perfil IS NOT NULL FROM identidade.usuarios u WHERE u.id = a.agendado_por) AS tem_foto,
                    to_char(a.hora_inicio, 'HH24:MI') AS hi, to_char(a.hora_fim, 'HH24:MI') AS hf`,
        [organizacaoId, data, agora],
      );
      for (const l of r.rows) {
        contagem.lembretes++;
        envios.push(avisoLembrete(l.email, l.nome, l.hi && l.hf ? `${l.hi} às ${l.hf}` : textoHorario(par), par, linksSeguros(organizacaoId, l.id, data, par.horaLimite), { data, temFoto: Boolean(l.tem_foto), situacao: 'Aguardando confirmação' }));
      }
    }

    if (confirmacaoVale && hora >= par.horaLimite) {
      // Não confirmou e não cancelou até a hora limite: falta automática. A fila de espera NÃO é chamada.
      // Confirmou e não compareceu: a falta é marcada manualmente pela administração.
      const r = await c.query(
        `UPDATE servicos.agendamentos_food_truck SET estado = 'falta', estado_em = $3
          WHERE organizacao_id = $1 AND data = $2 AND estado = 'agendada'
            AND (vaga_fixa_id IS NULL OR EXISTS (SELECT 1 FROM servicos.vagas_fixas_food_truck v WHERE v.organizacao_id = agendamentos_food_truck.organizacao_id AND v.id = agendamentos_food_truck.vaga_fixa_id AND v.confirmacao_email))
          RETURNING categoria, agendado_por, evento_id, (SELECT email FROM identidade.usuarios u WHERE u.id = agendado_por) AS email`,
        [organizacaoId, data, agora],
      );
      for (const l of r.rows) {
        contagem.liberadas++;
        if (l.evento_id) eventosParaRemover.push(l.evento_id as string);
        const punicao = await registrarFalta(c, organizacaoId, { usuarioId: l.agendado_por as string, data, agora, envios });
        if (punicao) eventosParaRemover.push(...punicao.eventosParaRemover);
        envios.push({
          para: l.email,
          assunto: 'Falta registrada na visita do Food Truck',
          texto: `Sua visita de ${dataBr(data)} virou falta, pois não foi confirmada nem cancelada até as ${limite}.${textoPunicao(punicao)}`,
        });
        // A fila de espera só é chamada por cancelamento (decisão de 19/12/2026): falta automática não convoca.
      }
    }

    const vencidas = await c.query(
      `UPDATE servicos.fila_espera_food_truck SET estado = 'expirada'
        WHERE organizacao_id = $1 AND estado = 'convocada' AND prazo_em <= $2
        RETURNING id, to_char(data, 'YYYY-MM-DD') AS data, categoria`,
      [organizacaoId, agora],
    );
    for (const v of vencidas.rows) {
      contagem.expiradas++;
      await registrarMovimento(c, organizacaoId, { filaId: v.id, data: v.data, categoria: v.categoria, tipo: 'expirada' });
      await convocarProximo(c, organizacaoId, v.data, v.categoria, agora, envios);
    }

    contagem.promovidas += await promoverFilaParaDiversos(c, organizacaoId, agora, envios);
  });

  for (const aviso of envios) await enviar(comVisual(aviso));
  return { ...contagem, eventosParaRemover };
}

export type Punicao = { bloqueadoAte: string; visitasCanceladas: string[]; eventosParaRemover: string[] };

/**
 * Registra a falta e aplica a punição (ver food_truck_faltas.ts). Conforme a Parametrização, cancela as visitas
 * marcadas depois de hoje e dentro do período bloqueado, e oferece as vagas à fila.
 */
export async function registrarFalta(
  c: pg.PoolClient, organizacaoId: string,
  p: { usuarioId: string; data: string; agora: Date; envios: Aviso[]; registradaPor?: string },
): Promise<Punicao | null> {
  const f = await c.query(
    `SELECT bloqueios_aplicados FROM servicos.fichas_food_truck
      WHERE organizacao_id = $1 AND usuario_id = $2 FOR UPDATE`,
    [organizacaoId, p.usuarioId],
  );
  if (!f.rows[0]) return null;
  const anteriores = f.rows[0].bloqueios_aplicados as number;
  const par = await lerParametros(c, organizacaoId);
  // Uma falta lançada com atraso nunca encurta um bloqueio em vigor.
  const bloqueadoAte = (await c.query(
    `UPDATE servicos.fichas_food_truck
        SET faltas_pendentes = 0, bloqueios_aplicados = bloqueios_aplicados + 1, bloqueado_ate = GREATEST(bloqueado_ate, $3::date)
      WHERE organizacao_id = $1 AND usuario_id = $2
      RETURNING to_char(bloqueado_ate, 'YYYY-MM-DD') AS ate`,
    [organizacaoId, p.usuarioId, somarMeses(p.data, mesesDeBloqueio(anteriores, par))],
  )).rows[0].ate as string;

  const punicao: Punicao = { bloqueadoAte, visitasCanceladas: [], eventosParaRemover: [] };
  if (cancelaVisitasMarcadas(anteriores, par)) {
    const r = await c.query(
      `UPDATE servicos.agendamentos_food_truck SET estado = 'cancelada', estado_em = $3
        WHERE organizacao_id = $1 AND agendado_por = $2 AND estado IN ('agendada','confirmada')
          AND data > $4::date AND data <= $5::date
        RETURNING to_char(data, 'YYYY-MM-DD') AS data, categoria, evento_id`,
      [organizacaoId, p.usuarioId, p.agora, horaLocal(p.agora).data, bloqueadoAte],
    );
    for (const v of r.rows) {
      punicao.visitasCanceladas.push(v.data as string);
      if (v.evento_id) punicao.eventosParaRemover.push(v.evento_id as string);
      await convocarProximo(c, organizacaoId, v.data, v.categoria, p.agora, p.envios);
    }
    punicao.visitasCanceladas.sort();
  }
  await registrar(c, {
    organizacaoId, usuarioId: p.registradaPor ?? null, acao: 'food_truck.falta_punida', alvoTipo: 'food_truck', alvoId: p.usuarioId,
    dados: { dataFalta: p.data, ordem: anteriores + 1, bloqueadoAte, visitasCanceladas: punicao.visitasCanceladas },
  });
  return punicao;
}

const dataBr = (d: string) => d.split('-').reverse().join('/');

/** Complemento do aviso de falta: bloqueio e destino das visitas já marcadas. */
function textoPunicao(p: Punicao | null): string {
  if (!p) return '';
  const visitas = p.visitasCanceladas.length
    ? `Estas visitas marcadas no período foram canceladas: ${p.visitasCanceladas.map(dataBr).join(', ')}.`
    : 'As demais visitas já marcadas continuam valendo.';
  return ` Você não pode fazer novos agendamentos até ${dataBr(p.bloqueadoAte)}. ${visitas}`;
}

/** A pessoa confirma a visita (até a hora limite). */
export async function confirmarVisita(pool: pg.Pool, organizacaoId: string, agendamentoId: string, usuarioId: string, agora: Date): Promise<void> {
  await comOrganizacao(pool, organizacaoId, async (c) => {
    const r = await c.query(
      `UPDATE servicos.agendamentos_food_truck SET estado = 'confirmada', estado_em = $4
        WHERE organizacao_id = $1 AND id = $2 AND agendado_por = $3 AND estado = 'agendada'
          AND to_char(data, 'YYYY-MM-DD') >= $5
        RETURNING to_char(data, 'YYYY-MM-DD') AS data`,
      [organizacaoId, agendamentoId, usuarioId, agora, horaLocal(agora).data],
    );
    const { horaLimite } = await lerParametros(c, organizacaoId);
    if (r.rowCount !== 1 || !prazoAberto(r.rows[0].data as string, agora, horaLimite)) {
      throw new ErroValidacao(`Esta visita não pode mais ser confirmada (o prazo termina às ${horaLimite}h do dia).`);
    }
  });
}

/** A pessoa cancela a própria visita. A vaga é liberada e a fila é chamada. */
export async function cancelarVisita(pool: pg.Pool, organizacaoId: string, agendamentoId: string, usuarioId: string, agora: Date, enviar: Envio): Promise<void> {
  const envios: Aviso[] = [];
  await comOrganizacao(pool, organizacaoId, async (c) => {
    await c.query("SELECT set_config('app.food_truck_notificacao', 'fornecedor', true)");
    const r = await c.query(
      `UPDATE servicos.agendamentos_food_truck SET estado = 'cancelada', estado_em = $4
        WHERE organizacao_id = $1 AND id = $2 AND agendado_por = $3 AND estado IN ('agendada','confirmada')
        RETURNING to_char(data, 'YYYY-MM-DD') AS data, categoria`,
      [organizacaoId, agendamentoId, usuarioId, agora],
    );
    if (r.rowCount !== 1) throw new ErroValidacao('Esta visita não pode ser cancelada');
    const { horaLimite } = await lerParametros(c, organizacaoId);
    if (!prazoAberto(r.rows[0].data as string, agora, horaLimite)) {
      throw new ErroValidacao(`O prazo para cancelar terminou às ${horaLimite}h do dia da visita. Sem cancelamento, a visita vira falta.`);
    }
    const l = r.rows[0];
    await convocarProximo(c, organizacaoId, l.data, l.categoria, agora, envios);
  });
  for (const aviso of envios) await enviar(comVisual(aviso));
}

/**
 * A pessoa convocada confirma a vaga reservada. Cria a visita (com agenda) e marca a fila como aceita,
 * na mesma transação. A reserva da própria pessoa não conta como ocupação.
 */
export async function aceitarConvocacao(
  pool: pg.Pool,
  organizacaoId: string,
  filaId: string,
  usuarioId: string,
  agora: Date,
  opcoes: { nome?: string; criarEvento?: (dados: { titulo: string; data: string; descricao: string }) => Promise<string> } = {},
): Promise<{ data: string; categoria: CategoriaFoodTruck; agendamentoId: string }> {
  return comOrganizacao(pool, organizacaoId, async (c) => {
    await c.query("SELECT set_config('app.food_truck_notificacao', 'fornecedor', true)");
    // Mesma ordem de travas que a convocação: data antes da linha da fila.
    const dataFila = (await c.query(
      "SELECT to_char(data, 'YYYY-MM-DD') AS data FROM servicos.fila_espera_food_truck WHERE organizacao_id=$1 AND id=$2 AND usuario_id=$3",
      [organizacaoId,filaId,usuarioId],
    )).rows[0]?.data as string | undefined;
    if (!dataFila) throw new ErroValidacao('Esta convocação não está mais disponível');
    await c.query('SELECT pg_advisory_xact_lock(hashtext($1))', [`food_truck:${organizacaoId}:${dataFila}`]);
    const f = (await c.query(
      `SELECT to_char(data, 'YYYY-MM-DD') AS data, categoria FROM servicos.fila_espera_food_truck
        WHERE organizacao_id = $1 AND id = $2 AND usuario_id = $3 AND estado = 'convocada' AND prazo_em > $4
        FOR UPDATE`,
      [organizacaoId, filaId, usuarioId, agora],
    )).rows[0] as { data: string; categoria: CategoriaFoodTruck } | undefined;
    if (!f) throw new ErroValidacao('Esta convocação não está mais disponível');
    await exigirCadastroAprovado(c, organizacaoId, usuarioId);
    await exigirRegulamentoAceito(c, organizacaoId, usuarioId);
    const bloqueio = (await c.query(
      `SELECT to_char(bloqueado_ate, 'YYYY-MM-DD') AS ate FROM servicos.fichas_food_truck
        WHERE organizacao_id = $1 AND usuario_id = $2 AND bloqueado_ate >= $3::date`,
      [organizacaoId, usuarioId, horaLocal(agora).data],
    )).rows[0];
    if (bloqueio) throw new ErroValidacao(`Seu Food Truck está bloqueado para novos agendamentos até ${dataBr(bloqueio.ate)}, por faltas.`);
    const parametros = await lerParametros(c, organizacaoId);
    await conferirJanelaAgendamento(c, organizacaoId, usuarioId, f.data, parametros, horaLocal(agora).data);
    await conferirLimitesDaPessoa(c, organizacaoId, usuarioId, f.data, parametros);
    const ocupadas = (await ocupacaoFoodTruck(c, organizacaoId, f.data, f.data, null, filaId, agora))[f.data];
    if (vagasRestantes(parametros.vagas, ocupadas)[f.categoria] <= 0) throw new ErroValidacao('Esta vaga não está mais disponível.');
    const nome = (opcoes.nome ?? '').trim() || 'Food Truck';
    const eventoId = opcoes.criarEvento
      ? await opcoes.criarEvento({ titulo: `${EMOJI_CATEGORIA[f.categoria]} ${nome}`, data: f.data, descricao: `Food Truck · visita das ${textoHorario(parametros)}` })
        .catch((e: unknown) => { console.warn('Visita reservada sem evento na agenda', e instanceof Error ? e.message : e); return null; })
      : null;
    const r = await c.query(
      `INSERT INTO servicos.agendamentos_food_truck (organizacao_id, data, categoria, nome, agendado_por, evento_id, estado, hora_inicio, hora_fim)
       VALUES ($1, $2, $3, $4, $5, $6, $7,
               (SELECT hora_inicio FROM servicos.fichas_food_truck WHERE organizacao_id = $1 AND usuario_id = $5),
               (SELECT hora_fim FROM servicos.fichas_food_truck WHERE organizacao_id = $1 AND usuario_id = $5)) RETURNING id`,
      // Vaga aceita no próprio dia já vale como confirmação: não pode virar falta automática.
      [organizacaoId, f.data, f.categoria, nome, usuarioId, eventoId, f.data === horaLocal(agora).data ? 'confirmada' : 'agendada'],
    );
    await c.query(`UPDATE servicos.fila_espera_food_truck SET estado = 'aceita' WHERE organizacao_id = $1 AND id = $2`, [organizacaoId, filaId]);
    await registrarMovimento(c, organizacaoId, { filaId, data: f.data, categoria: f.categoria, tipo: 'aceita', usuarioId });
    return { data: f.data, categoria: f.categoria, agendamentoId: r.rows[0].id as string };
  });
}

/** A pessoa convocada recusa a vaga. A vaga volta a ser oferecida para o próximo da fila. */
export async function recusarConvocacao(pool: pg.Pool, organizacaoId: string, filaId: string, usuarioId: string, agora: Date, enviar: Envio): Promise<void> {
  const envios: Aviso[] = [];
  await comOrganizacao(pool, organizacaoId, async (c) => {
    const r = await c.query(
      `UPDATE servicos.fila_espera_food_truck SET estado = 'recusada'
        WHERE organizacao_id = $1 AND id = $2 AND usuario_id = $3 AND estado = 'convocada' AND prazo_em > $4
        RETURNING to_char(data, 'YYYY-MM-DD') AS data, categoria`,
      [organizacaoId, filaId, usuarioId, agora],
    );
    if (r.rowCount !== 1) throw new ErroValidacao('Esta convocação não está mais disponível');
    const l = r.rows[0];
    await registrarMovimento(c, organizacaoId, { filaId, data: l.data, categoria: l.categoria, tipo: 'recusada', usuarioId });
    await convocarProximo(c, organizacaoId, l.data, l.categoria, agora, envios);
  });
  for (const aviso of envios) await enviar(comVisual(aviso));
}

/** Cancelamento feito pela administração (food_truck.gerenciar). Libera a vaga e convoca a fila. */
export async function cancelarVisitaDaAdministracao(
  pool: pg.Pool, ctx: { organizacaoId: string; usuarioId: string }, agendamentoId: string, agora: Date, enviar: Envio,
): Promise<{ eventoId: string | null }> {
  const envios: Aviso[] = [];
  let eventoId: string | null = null;
  await comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await c.query("SELECT set_config('app.food_truck_notificacao', 'administracao', true)");
    await exigir(c, ctx, 'food_truck.gerenciar');
    const r = await c.query(
      `UPDATE servicos.agendamentos_food_truck SET estado = 'cancelada', estado_em = $2
        WHERE organizacao_id = $3 AND id = $1 AND estado IN ('agendada','confirmada')
        RETURNING to_char(data, 'YYYY-MM-DD') AS data, categoria, evento_id`,
      [agendamentoId, agora, ctx.organizacaoId],
    );
    if (r.rowCount !== 1) throw new ErroValidacao('Esta visita não pode ser cancelada');
    const l = r.rows[0];
    eventoId = (l.evento_id as string | null) ?? null;
    await convocarProximo(c, ctx.organizacaoId, l.data, l.categoria, agora, envios);
  });
  for (const aviso of envios) await enviar(comVisual(aviso));
  return { eventoId };
}

/** Administração marca falta de visita confirmada que não compareceu (food_truck.gerenciar). Segue a escada de bloqueios. */
export async function marcarFaltaDaAdministracao(
  pool: pg.Pool, ctx: { organizacaoId: string; usuarioId: string }, agendamentoId: string, agora: Date, enviar: Envio,
): Promise<{ eventosParaRemover: string[]; visitasCanceladas: number }> {
  const envios: Aviso[] = [];
  const resultado = { eventosParaRemover: [] as string[], visitasCanceladas: 0 };
  await comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'food_truck.gerenciar');
    const { data: hoje } = horaLocal(agora);
    const r = await c.query(
      `UPDATE servicos.agendamentos_food_truck SET estado = 'falta', estado_em = $2
        WHERE organizacao_id = $3 AND id = $1 AND estado = 'confirmada' AND data <= $4::date
        RETURNING to_char(data, 'YYYY-MM-DD') AS data, agendado_por,
          (SELECT email FROM identidade.usuarios u WHERE u.id = agendado_por) AS email`,
      [agendamentoId, agora, ctx.organizacaoId, hoje],
    );
    if (r.rowCount !== 1) throw new ErroValidacao('Só é possível marcar falta de visita confirmada já realizada');
    const l = r.rows[0];
    const punicao = await registrarFalta(c, ctx.organizacaoId, { usuarioId: l.agendado_por as string, data: l.data as string, agora, envios, registradaPor: ctx.usuarioId });
    resultado.eventosParaRemover = punicao?.eventosParaRemover ?? [];
    resultado.visitasCanceladas = punicao?.visitasCanceladas.length ?? 0;
    envios.push({
      para: l.email as string,
      assunto: 'Falta registrada na visita do Food Truck',
      texto: `Sua visita de ${dataBr(l.data as string)} foi marcada como falta, pois você confirmou e não compareceu.${textoPunicao(punicao)}`,
    });
  });
  for (const aviso of envios) await enviar(comVisual(aviso));
  return resultado;
}

function validarJustificativa(texto: string): string {
  const t = (texto ?? '').trim();
  if (t.length < 10 || t.length > 500) throw new ErroValidacao('Informe a justificativa (de 10 a 500 caracteres).');
  return t;
}

/** Encerramento administrativo de uma fila (data e categoria), com justificativa. Registra na trilha. */
export async function encerrarFilaAdmin(
  pool: pg.Pool,
  ctx: { organizacaoId: string; usuarioId: string },
  p: { data: string; categoria: CategoriaFoodTruck; justificativa: string },
): Promise<number> {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(p.data)) throw new ErroValidacao('Data inválida');
  if (!categoriaValida(p.categoria)) throw new ErroValidacao('Categoria inválida');
  const justificativa = validarJustificativa(p.justificativa);
  return comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'food_truck.gerenciar');
    await c.query('SELECT pg_advisory_xact_lock(hashtext($1))', [`food_truck:${ctx.organizacaoId}:${p.data}`]);
    const r = await c.query(
      `UPDATE servicos.fila_espera_food_truck SET estado = 'encerrada'
        WHERE organizacao_id = $1 AND data = $2 AND categoria = $3 AND estado IN ('aguardando','convocada')
        RETURNING id`,
      [ctx.organizacaoId, p.data, p.categoria],
    );
    for (const linha of r.rows) {
      await registrarMovimento(c, ctx.organizacaoId, { filaId: linha.id, data: p.data, categoria: p.categoria, tipo: 'encerrada', detalhe: justificativa, usuarioId: ctx.usuarioId });
    }
    await registrar(c, {
      organizacaoId: ctx.organizacaoId,
      usuarioId: ctx.usuarioId,
      acao: 'fila_food_truck_encerrada',
      alvoTipo: 'fila_food_truck',
      dados: { data: p.data, categoria: p.categoria, quantidade: r.rowCount ?? 0, justificativa },
    });
    return r.rowCount ?? 0;
  });
}

/** Cancelamento administrativo de uma inscrição. Se estava convocada, a vaga vai para o próximo da fila. */
export async function cancelarInscricaoAdmin(
  pool: pg.Pool,
  ctx: { organizacaoId: string; usuarioId: string },
  p: { filaId: string; justificativa: string },
  enviar: Envio,
  agora: Date = new Date(),
): Promise<void> {
  const justificativa = validarJustificativa(p.justificativa);
  const envios: Aviso[] = [];
  await comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await exigir(c, ctx, 'food_truck.gerenciar');
    const atual = (await c.query(
      `SELECT estado, to_char(data, 'YYYY-MM-DD') AS data, categoria FROM servicos.fila_espera_food_truck
        WHERE organizacao_id = $1 AND id = $2 FOR UPDATE`,
      [ctx.organizacaoId, p.filaId],
    )).rows[0] as { estado: string; data: string; categoria: CategoriaFoodTruck } | undefined;
    if (!atual || !['aguardando', 'convocada'].includes(atual.estado)) throw new ErroValidacao('Esta inscrição não está mais ativa.');
    await c.query(`UPDATE servicos.fila_espera_food_truck SET estado = 'cancelada_admin' WHERE organizacao_id = $1 AND id = $2`, [ctx.organizacaoId, p.filaId]);
    await registrarMovimento(c, ctx.organizacaoId, { filaId: p.filaId, data: atual.data, categoria: atual.categoria, tipo: 'cancelada_admin', detalhe: justificativa, usuarioId: ctx.usuarioId });
    if (atual.estado === 'convocada') await convocarProximo(c, ctx.organizacaoId, atual.data, atual.categoria, agora, envios);
    await registrar(c, {
      organizacaoId: ctx.organizacaoId,
      usuarioId: ctx.usuarioId,
      acao: 'fila_food_truck_inscricao_cancelada',
      alvoTipo: 'fila_food_truck',
      alvoId: p.filaId,
      dados: { data: atual.data, categoria: atual.categoria, estadoAnterior: atual.estado, justificativa },
    });
  });
  for (const aviso of envios) await enviar(comVisual(aviso));
}

/** Administração registra que o food truck compareceu (food_truck.gerenciar). Só visita confirmada cuja data já chegou. */
export async function registrarPresencaAdmin(pool: pg.Pool, ctx: { organizacaoId: string; usuarioId: string }, visitaId: string, hoje: string): Promise<void> {
  await comOrganizacao(pool, ctx.organizacaoId, async (c) => {
    await c.query("SELECT set_config('app.food_truck_notificacao', 'administracao', true)");
    await exigir(c, ctx, 'food_truck.gerenciar');
    const r = await c.query(
      `UPDATE servicos.agendamentos_food_truck SET presenca_registrada_em = now(), presenca_registrada_por = $3
        WHERE organizacao_id = $1 AND id = $2 AND estado = 'confirmada' AND data <= $4::date AND presenca_registrada_em IS NULL
        RETURNING nome, to_char(data, 'YYYY-MM-DD') AS data`,
      [ctx.organizacaoId, visitaId, ctx.usuarioId, hoje],
    );
    if (!r.rowCount) throw new ErroValidacao('Visita não encontrada ou não está aguardando tratamento.');
    await registrar(c, {
      organizacaoId: ctx.organizacaoId, usuarioId: ctx.usuarioId, acao: 'food_truck_presenca_registrada', alvoTipo: 'agendamento_food_truck', alvoId: visitaId,
      dados: { data: r.rows[0].data },
    });
  });
}
