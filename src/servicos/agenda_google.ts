import { createSign } from 'node:crypto';
import { ErroValidacao } from '../nucleo/erros';
import type { Publicacao } from './publicacao_agenda/tipos';

/**
 * Cria eventos com horário na agenda da associação pela API do Google Agenda.
 * As credenciais da conta de serviço vêm de GOOGLE_AGENDA_CREDENCIAIS (JSON) e nunca ficam no repositório.
 */
export type CredenciaisGoogle = { client_email: string; private_key: string; token_uri: string };

const ESCOPO = 'https://www.googleapis.com/auth/calendar.events';
const API = 'https://www.googleapis.com/calendar/v3';
type Buscar = typeof fetch;

export function lerCredenciais(texto = process.env.GOOGLE_AGENDA_CREDENCIAIS): CredenciaisGoogle {
  if (!texto) throw new Error('Agenda do Google não configurada (GOOGLE_AGENDA_CREDENCIAIS)');
  const j = JSON.parse(texto) as Partial<CredenciaisGoogle>;
  if (!j.client_email || !j.private_key || !j.token_uri) throw new Error('Credenciais da agenda incompletas');
  return { client_email: j.client_email, private_key: j.private_key, token_uri: j.token_uri };
}

const base64url = (s: string | Buffer) => Buffer.from(s).toString('base64url');

export function montarJwt(c: CredenciaisGoogle, agora = Math.floor(Date.now() / 1000)): string {
  const cabecalho = base64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const corpo = base64url(JSON.stringify({ iss: c.client_email, scope: ESCOPO, aud: c.token_uri, iat: agora, exp: agora + 3600 }));
  const assinatura = createSign('RSA-SHA256').update(`${cabecalho}.${corpo}`).sign(c.private_key).toString('base64url');
  return `${cabecalho}.${corpo}.${assinatura}`;
}

export async function obterToken(c: CredenciaisGoogle, buscar: Buscar = fetch): Promise<string> {
  const r = await buscar(c.token_uri, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: montarJwt(c) }),
  });
  if (!r.ok) throw new Error(`Falha ao autenticar na agenda (${r.status})`);
  return ((await r.json()) as { access_token: string }).access_token;
}

/** Horário da visita do Food Truck: 18h às 22h, em Brasília (UTC-3, sem horário de verão). */
export const HORARIO_FOOD_TRUCK = { inicio: '18:00', fim: '22:00' } as const;

export async function criarEventoComHorario(
  p: { calendarId: string; titulo: string; data: string; descricao?: string },
  opcoes: { credenciais?: CredenciaisGoogle; buscar?: Buscar } = {},
): Promise<string> {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(p.data)) throw new ErroValidacao('Data inválida');
  const buscar = opcoes.buscar ?? fetch;
  const credenciais = opcoes.credenciais ?? lerCredenciais();
  const token = await obterToken(credenciais, buscar);
  const r = await buscar(`${API}/calendars/${encodeURIComponent(p.calendarId)}/events`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      summary: p.titulo,
      description: p.descricao ?? '',
      start: { dateTime: `${p.data}T${HORARIO_FOOD_TRUCK.inicio}:00-03:00`, timeZone: 'America/Sao_Paulo' },
      end: { dateTime: `${p.data}T${HORARIO_FOOD_TRUCK.fim}:00-03:00`, timeZone: 'America/Sao_Paulo' },
    }),
  });
  if (!r.ok) throw new Error(`Falha ao criar evento na agenda (${r.status})`);
  return ((await r.json()) as { id: string }).id;
}

/**
 * Publica (cria ou atualiza) um evento a partir de uma Publicação. Com eventoId, atualiza o mesmo evento (idempotente);
 * sem eventoId, cria. Marca o evento como da integração (extendedProperties.private) para que a reconciliação nunca toque
 * em eventos manuais ou de outros módulos. Devolve o id do evento.
 */
/** O Google não pode prender o agendamento: passado este prazo, a publicação fica para depois. */
const PRAZO_GOOGLE_MS = 10_000;

export async function publicarEventoAgenda(
  p: { calendarId: string; publicacao: Publicacao; eventoId?: string | null; marcador: { tipo: string; referencia: string } },
  opcoes: { credenciais?: CredenciaisGoogle; buscar?: Buscar } = {},
): Promise<string> {
  const pub = p.publicacao;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(pub.data) || !/^\d{2}:\d{2}$/.test(pub.inicio) || !/^\d{2}:\d{2}$/.test(pub.fim)) throw new ErroValidacao('Data ou horário inválido');
  const buscar = opcoes.buscar ?? fetch;
  const credenciais = opcoes.credenciais ?? lerCredenciais();
  const token = await obterToken(credenciais, buscar);
  const corpo: Record<string, unknown> = {
    summary: pub.titulo,
    description: pub.descricao,
    start: { dateTime: `${pub.data}T${pub.inicio}:00-03:00`, timeZone: 'America/Sao_Paulo' },
    end: { dateTime: `${pub.data}T${pub.fim}:00-03:00`, timeZone: 'America/Sao_Paulo' },
    extendedProperties: { private: { origem: 'meunier', tipo: p.marcador.tipo, referencia: p.marcador.referencia } },
  };
  if (pub.local) corpo.location = pub.local;
  corpo.colorId = pub.colorId ?? null; // null: cor padrão da agenda
  const base = `${API}/calendars/${encodeURIComponent(p.calendarId)}/events`;
  if (p.eventoId) {
    const r = await buscar(`${base}/${encodeURIComponent(p.eventoId)}`, {
      method: 'PATCH',
      signal: AbortSignal.timeout(PRAZO_GOOGLE_MS),
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(corpo),
    });
    if (r.ok) return p.eventoId;
    if (r.status !== 404 && r.status !== 410) throw new Error(`Falha ao atualizar evento na agenda (${r.status})`);
    // Evento removido manualmente: cria de novo.
  }
  const r = await buscar(base, {
    method: 'POST',
    signal: AbortSignal.timeout(PRAZO_GOOGLE_MS),
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(corpo),
  });
  if (!r.ok) throw new Error(`Falha ao criar evento na agenda (${r.status})`);
  return ((await r.json()) as { id: string }).id;
}

/** Id do evento que o sistema já criou com este marcador, ou null. */
export async function buscarEventoPorMarcador(
  p: { calendarId: string; tipo: string; referencia: string },
  opcoes: { credenciais?: CredenciaisGoogle; buscar?: Buscar } = {},
): Promise<string | null> {
  const buscar = opcoes.buscar ?? fetch;
  const token = await obterToken(opcoes.credenciais ?? lerCredenciais(), buscar);
  const q = new URLSearchParams([['privateExtendedProperty', `referencia=${p.referencia}`], ['privateExtendedProperty', `tipo=${p.tipo}`]]);
  const r = await buscar(`${API}/calendars/${encodeURIComponent(p.calendarId)}/events?${q}`, {
    headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(PRAZO_GOOGLE_MS),
  });
  if (!r.ok) throw new Error(`Falha ao consultar a agenda (${r.status})`);
  return ((await r.json()) as { items?: { id: string }[] }).items?.[0]?.id ?? null;
}

/** Paleta de cores de eventos da conta (colors.get, campo "event"), para validar os colorId configurados. */
export async function obterPaletaGoogle(opcoes: { credenciais?: CredenciaisGoogle; buscar?: Buscar } = {}): Promise<Record<string, { background: string }>> {
  const buscar = opcoes.buscar ?? fetch;
  const token = await obterToken(opcoes.credenciais ?? lerCredenciais(), buscar);
  const r = await buscar(`${API}/colors`, { headers: { Authorization: `Bearer ${token}` } });
  if (!r.ok) throw new Error(`Falha ao consultar as cores da agenda (${r.status})`);
  return ((await r.json()) as { event: Record<string, { background: string }> }).event ?? {};
}

/** Lê um evento (só id, status e cor). Null quando não existe ou foi cancelado. */
export async function obterCorEventoAgenda(
  p: { calendarId: string; eventoId: string }, opcoes: { credenciais?: CredenciaisGoogle; buscar?: Buscar; token?: string } = {},
): Promise<{ colorId: string | null } | null> {
  const buscar = opcoes.buscar ?? fetch;
  const token = opcoes.token ?? await obterToken(opcoes.credenciais ?? lerCredenciais(), buscar);
  const r = await buscar(`${API}/calendars/${encodeURIComponent(p.calendarId)}/events/${encodeURIComponent(p.eventoId)}?fields=id,status,colorId`, { headers: { Authorization: `Bearer ${token}` } });
  if (r.status === 404 || r.status === 410) return null;
  if (!r.ok) throw Object.assign(new Error(`Falha ao ler evento (${r.status})`), { status: r.status });
  const e = (await r.json()) as { status?: string; colorId?: string };
  if (e.status === 'cancelled') return null;
  return { colorId: e.colorId ?? null };
}

/** Altera somente a cor do evento (events.patch, sem notificar participantes). colorId null volta à cor da agenda. */
export async function alterarCorEventoAgenda(
  p: { calendarId: string; eventoId: string; colorId: string | null }, opcoes: { credenciais?: CredenciaisGoogle; buscar?: Buscar; token?: string } = {},
): Promise<void> {
  const buscar = opcoes.buscar ?? fetch;
  const token = opcoes.token ?? await obterToken(opcoes.credenciais ?? lerCredenciais(), buscar);
  const r = await buscar(`${API}/calendars/${encodeURIComponent(p.calendarId)}/events/${encodeURIComponent(p.eventoId)}?sendUpdates=none`, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ colorId: p.colorId }),
  });
  if (!r.ok) throw Object.assign(new Error(`Falha ao alterar a cor do evento (${r.status})`), { status: r.status });
}

export type EventoListado = {
  id: string; titulo: string; descricao: string; inicio: string; colorId: string | null;
  origem: string | null; tipo: string | null; recorrente: boolean;
};

/** Lista os eventos da agenda (só os campos necessários), com paginação. Ignora cancelados. */
export async function listarEventosAgenda(
  p: { calendarId: string; de: string; ate: string }, opcoes: { credenciais?: CredenciaisGoogle; buscar?: Buscar; token?: string } = {},
): Promise<EventoListado[]> {
  const buscar = opcoes.buscar ?? fetch;
  const token = opcoes.token ?? await obterToken(opcoes.credenciais ?? lerCredenciais(), buscar);
  const eventos: EventoListado[] = [];
  let pagina: string | undefined;
  for (let i = 0; i < 50; i++) {
    const q = new URLSearchParams({
      timeMin: `${p.de}T00:00:00-03:00`, timeMax: `${p.ate}T23:59:59-03:00`, singleEvents: 'false', maxResults: '250', showDeleted: 'false',
      fields: 'nextPageToken,items(id,status,summary,description,start,colorId,recurrence,extendedProperties)',
    });
    if (pagina) q.set('pageToken', pagina);
    const r = await buscar(`${API}/calendars/${encodeURIComponent(p.calendarId)}/events?${q}`, { headers: { Authorization: `Bearer ${token}` } });
    if (!r.ok) throw Object.assign(new Error(`Falha ao listar eventos da agenda (${r.status})`), { status: r.status });
    const j = (await r.json()) as { nextPageToken?: string; items?: Array<{ id: string; status?: string; summary?: string; description?: string; start?: { date?: string; dateTime?: string }; colorId?: string; recurrence?: string[]; extendedProperties?: { private?: Record<string, string> } }> };
    for (const e of j.items ?? []) {
      if (e.status === 'cancelled') continue;
      eventos.push({
        id: e.id, titulo: e.summary ?? '', descricao: e.description ?? '', inicio: (e.start?.dateTime ?? e.start?.date ?? '').slice(0, 10),
        colorId: e.colorId ?? null, origem: e.extendedProperties?.private?.origem ?? null, tipo: e.extendedProperties?.private?.tipo ?? null,
        recorrente: Boolean(e.recurrence?.length),
      });
    }
    pagina = j.nextPageToken;
    if (!pagina) break;
  }
  return eventos;
}

/** Agenda pública oficial da associação (ID não é segredo). */
export const AGENDA_ASSOCIACAO_ID = 'dae7d1550b615120ecb2042a0c7e841c97379e45e6ed7758888a95ed2c844eb4@group.calendar.google.com';

export type EventoAgenda = { id: string; titulo: string; inicio: string; diaInteiro: boolean };

/** Próximos eventos da agenda, em ordem de início, para leitura na página do portal. */
export async function listarProximosEventos(
  calendarId: string,
  opcoes: { dias?: number; limite?: number; agora?: Date; credenciais?: CredenciaisGoogle; buscar?: Buscar } = {},
): Promise<EventoAgenda[]> {
  const agora = opcoes.agora ?? new Date();
  const fim = new Date(agora.getTime() + (opcoes.dias ?? 30) * 86400000);
  const buscar = opcoes.buscar ?? fetch;
  const credenciais = opcoes.credenciais ?? lerCredenciais();
  const token = await obterToken(credenciais, buscar);
  const url = new URL(`${API}/calendars/${encodeURIComponent(calendarId)}/events`);
  url.searchParams.set('timeMin', agora.toISOString());
  url.searchParams.set('timeMax', fim.toISOString());
  url.searchParams.set('singleEvents', 'true');
  url.searchParams.set('orderBy', 'startTime');
  url.searchParams.set('maxResults', String(opcoes.limite ?? 10));
  const r = await buscar(url, { headers: { Authorization: `Bearer ${token}` } });
  if (!r.ok) throw new Error(`Falha ao listar a agenda (${r.status})`);
  const j = (await r.json()) as { items?: { id: string; summary?: string; start?: { dateTime?: string; date?: string } }[] };
  return (j.items ?? []).map((e) => ({
    id: e.id,
    titulo: (e.summary ?? 'Sem título').trim(),
    inicio: e.start?.dateTime ?? `${e.start?.date}T12:00:00-03:00`,
    diaInteiro: !e.start?.dateTime,
  }));
}

/** Remove um evento da agenda da associação. Evento já inexistente conta como removido. */
export async function excluirEventoAgenda(
  p: { calendarId: string; eventoId: string },
  opcoes: { credenciais?: CredenciaisGoogle; buscar?: Buscar } = {},
): Promise<void> {
  const buscar = opcoes.buscar ?? fetch;
  const credenciais = opcoes.credenciais ?? lerCredenciais();
  const token = await obterToken(credenciais, buscar);
  const r = await buscar(`${API}/calendars/${encodeURIComponent(p.calendarId)}/events/${encodeURIComponent(p.eventoId)}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!r.ok && r.status !== 404 && r.status !== 410) throw new Error(`Falha ao remover evento da agenda (${r.status})`);
}

export type EventoGoogleDetalhado = {
  id: string; titulo: string; data: string; horaInicio: string | null; horaFim: string | null;
  local: string | null; descricao: string | null; origem: string | null; colorId: string | null;
};

/** Converte um instante do Google para data e hora em São Paulo. */
function emSaoPaulo(dt: string): { data: string; hora: string } {
  const p = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
    .formatToParts(new Date(dt));
  const v = (t: string) => p.find((x) => x.type === t)?.value ?? '';
  return { data: `${v('year')}-${v('month')}-${v('day')}`, hora: `${v('hour')}:${v('minute')}` };
}

/** Eventos do período com horário, recorrências expandidas, para exibir na agenda da administração. */
export async function listarEventosDetalhados(
  p: { calendarId: string; de: string; ate: string }, opcoes: { credenciais?: CredenciaisGoogle; buscar?: Buscar; token?: string } = {},
): Promise<EventoGoogleDetalhado[]> {
  const buscar = opcoes.buscar ?? fetch;
  const token = opcoes.token ?? await obterToken(opcoes.credenciais ?? lerCredenciais(), buscar);
  const eventos: EventoGoogleDetalhado[] = [];
  let pagina: string | undefined;
  for (let i = 0; i < 20; i++) {
    const q = new URLSearchParams({
      timeMin: `${p.de}T00:00:00-03:00`, timeMax: `${p.ate}T23:59:59-03:00`, singleEvents: 'true', orderBy: 'startTime', maxResults: '250', showDeleted: 'false',
      fields: 'nextPageToken,items(id,recurringEventId,status,summary,description,location,start,end,colorId,extendedProperties)',
    });
    if (pagina) q.set('pageToken', pagina);
    const r = await buscar(`${API}/calendars/${encodeURIComponent(p.calendarId)}/events?${q}`, { headers: { Authorization: `Bearer ${token}` } });
    if (!r.ok) throw Object.assign(new Error(`Falha ao listar eventos da agenda (${r.status})`), { status: r.status });
    const j = (await r.json()) as { nextPageToken?: string; items?: Array<{ id: string; recurringEventId?: string; colorId?: string; status?: string; summary?: string; description?: string; location?: string; start?: { date?: string; dateTime?: string }; end?: { date?: string; dateTime?: string }; extendedProperties?: { private?: Record<string, string> } }> };
    for (const e of j.items ?? []) {
      if (e.status === 'cancelled') continue;
      const origem = e.extendedProperties?.private?.origem ?? null;
      const base = { id: e.id, titulo: e.summary || '(sem título)', local: e.location || null, descricao: e.description || null, origem, colorId: e.colorId ?? null };
      if (e.start?.dateTime) {
        const ini = emSaoPaulo(e.start.dateTime);
        const fim = e.end?.dateTime ? emSaoPaulo(e.end.dateTime) : null;
        eventos.push({ ...base, data: ini.data, horaInicio: ini.hora, horaFim: fim && fim.data === ini.data ? fim.hora : null });
      } else if (e.start?.date) {
        eventos.push({ ...base, data: e.start.date, horaInicio: null, horaFim: null });
      }
    }
    pagina = j.nextPageToken;
    if (!pagina) break;
  }
  return eventos;
}
