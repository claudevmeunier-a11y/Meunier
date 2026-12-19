import { createHmac, timingSafeEqual } from 'node:crypto';
import type pg from 'pg';
import { comOrganizacao } from '../nucleo/db';
import { ErroValidacao } from '../nucleo/erros';
import { registrar } from '../auditoria/registro';
import { confirmarVisita, cancelarVisita, type Envio } from './food_truck_automacao';
import { lerParametros } from './food_truck_parametros';

/**
 * Links de ação do e-mail (confirmar ou cancelar a visita) sem login.
 * O link leva a uma página com um botão: abrir o link não muda nada (leitores de e-mail e antivírus abrem links sozinhos).
 * Token assinado (HMAC-SHA256 com chave derivada de MEUNIER_CHAVE_CIFRA): organização, visita, ação e validade.
 * Vale só para aquela visita e ação, e só até a hora limite do dia da visita. As regras de prazo continuam no serviço.
 */
export type AcaoEmail = 'confirmar' | 'cancelar';
type TipoToken = AcaoEmail | 'foto';

function chave(): Buffer {
  const b64 = process.env.MEUNIER_CHAVE_CIFRA;
  if (!b64) throw new Error('MEUNIER_CHAVE_CIFRA ausente');
  return createHmac('sha256', Buffer.from(b64, 'base64')).update('food-truck:link-email:v1').digest();
}

const b64url = (b: Buffer) => b.toString('base64url');

export function gerarTokenAcao(p: { organizacaoId: string; agendamentoId: string; acao: TipoToken; expiraEm: Date }): string {
  const corpo = b64url(Buffer.from(JSON.stringify({ o: p.organizacaoId, a: p.agendamentoId, t: p.acao, e: Math.floor(p.expiraEm.getTime() / 1000) })));
  const assinatura = b64url(createHmac('sha256', chave()).update(corpo).digest());
  return `${corpo}.${assinatura}`;
}

export function lerTokenAcao(token: string, agora = new Date()): { organizacaoId: string; agendamentoId: string; acao: AcaoEmail } | null {
  const t = lerToken(token, agora);
  return t && t.acao !== 'foto' ? { ...t, acao: t.acao } : null;
}

/** Token só para exibir a logomarca do fornecedor no e-mail (não permite nenhuma ação). */
export function lerTokenFoto(token: string, agora = new Date()): { organizacaoId: string; agendamentoId: string } | null {
  const t = lerToken(token, agora);
  return t && t.acao === 'foto' ? { organizacaoId: t.organizacaoId, agendamentoId: t.agendamentoId } : null;
}

function lerToken(token: string, agora: Date): { organizacaoId: string; agendamentoId: string; acao: TipoToken } | null {
  const [corpo, assinatura] = token.split('.');
  if (!corpo || !assinatura || token.length > 600) return null;
  const esperada = createHmac('sha256', chave()).update(corpo).digest();
  const recebida = Buffer.from(assinatura, 'base64url');
  if (recebida.length !== esperada.length || !timingSafeEqual(recebida, esperada)) return null;
  try {
    const d = JSON.parse(Buffer.from(corpo, 'base64url').toString('utf8')) as { o: string; a: string; t: string; e: number };
    if (d.t !== 'confirmar' && d.t !== 'cancelar' && d.t !== 'foto') return null;
    if (typeof d.e !== 'number' || d.e * 1000 <= agora.getTime()) return null;
    if (!/^[0-9a-f-]{36}$/i.test(d.o) || !/^[0-9a-f-]{36}$/i.test(d.a)) return null;
    return { organizacaoId: d.o, agendamentoId: d.a, acao: d.t as TipoToken };
  } catch { return null; }
}

/** Fim do prazo da visita: hora limite (Parametrização) do dia da visita, horário de Brasília. */
export function limiteDaVisita(data: string, horaLimite: number): Date {
  return new Date(`${data}T${String(horaLimite).padStart(2, '0')}:00:00-03:00`);
}

const urlSite = () => {
  const u = (process.env.MEUNIER_URL_PUBLICA ?? '').trim().replace(/\/+$/, '');
  return /^https:\/\//.test(u) ? u : 'https://www.goldenpark.eco.br';
};

export function linksDaVisita(organizacaoId: string, agendamentoId: string, data: string, horaLimite: number): { confirmar: string; cancelar: string; foto: string } {
  const expiraEm = limiteDaVisita(data, horaLimite);
  const link = (acao: AcaoEmail) => `${urlSite()}/visita-food-truck/${gerarTokenAcao({ organizacaoId, agendamentoId, acao, expiraEm })}`;
  // A logomarca continua aparecendo no e-mail por 30 dias.
  const foto = `${urlSite()}/visita-food-truck/foto/${gerarTokenAcao({ organizacaoId, agendamentoId, acao: 'foto', expiraEm: new Date(expiraEm.getTime() + 30 * 86400_000) })}`;
  return { confirmar: link('confirmar'), cancelar: link('cancelar'), foto };
}

/** Foto de perfil/logomarca do fornecedor da visita (para o e-mail). Null se não houver. */
export async function fotoDaVisita(pool: pg.Pool, organizacaoId: string, agendamentoId: string): Promise<{ tipo: string; dados: Buffer } | null> {
  return comOrganizacao(pool, organizacaoId, async (c) => {
    const l = (await c.query(
      `SELECT u.foto_perfil, u.foto_perfil_tipo FROM servicos.agendamentos_food_truck a JOIN identidade.usuarios u ON u.id = a.agendado_por
        WHERE a.organizacao_id = $1 AND a.id = $2 AND u.foto_perfil IS NOT NULL`, [organizacaoId, agendamentoId])).rows[0];
    return l ? { tipo: l.foto_perfil_tipo as string, dados: l.foto_perfil as Buffer } : null;
  });
}

export type VisitaDoLink = { id: string; nome: string; data: string; estado: string; horario: string | null; usuarioId: string; eventoId: string | null; horaLimite: number };

/** Dados para a página do link (só o necessário: nome do food truck, data, horário e situação). */
export async function visitaDoLink(pool: pg.Pool, organizacaoId: string, agendamentoId: string): Promise<VisitaDoLink | null> {
  return comOrganizacao(pool, organizacaoId, async (c) => {
    const l = (await c.query(
      `SELECT a.id, coalesce(f.nome, a.nome) AS nome, to_char(a.data, 'YYYY-MM-DD') AS data, a.estado, a.agendado_por, a.evento_id,
              to_char(coalesce(a.hora_inicio, f.hora_inicio), 'HH24:MI') AS hi, to_char(coalesce(a.hora_fim, f.hora_fim), 'HH24:MI') AS hf
         FROM servicos.agendamentos_food_truck a
         LEFT JOIN servicos.fichas_food_truck f ON f.organizacao_id = a.organizacao_id AND f.usuario_id = a.agendado_por
        WHERE a.organizacao_id = $1 AND a.id = $2`,
      [organizacaoId, agendamentoId],
    )).rows[0];
    if (!l) return null;
    const par = await lerParametros(c, organizacaoId);
    return {
      id: l.id, nome: l.nome, data: l.data, estado: l.estado, usuarioId: l.agendado_por, eventoId: l.evento_id ?? null,
      horario: l.hi && l.hf ? `${l.hi} às ${l.hf}` : `${par.horaInicio}h às ${par.horaFim}h`, horaLimite: par.horaLimite,
    };
  });
}

/** Executa a ação do link (depois do clique no botão da página). Usa as mesmas regras do portal e registra a origem. */
export async function executarAcaoDoLink(pool: pg.Pool, token: string, enviar: Envio, agora = new Date()): Promise<{ acao: AcaoEmail; visita: VisitaDoLink }> {
  const t = lerTokenAcao(token, agora);
  if (!t) throw new ErroValidacao('Este link não vale mais. Entre no portal para ver sua visita.');
  const v = await visitaDoLink(pool, t.organizacaoId, t.agendamentoId);
  if (!v) throw new ErroValidacao('Visita não encontrada.');
  if (t.acao === 'confirmar') {
    if (v.estado === 'confirmada') return { acao: t.acao, visita: v };
    await confirmarVisita(pool, t.organizacaoId, v.id, v.usuarioId, agora);
  } else {
    if (v.estado === 'cancelada') return { acao: t.acao, visita: v };
    await cancelarVisita(pool, t.organizacaoId, v.id, v.usuarioId, agora, enviar);
  }
  await comOrganizacao(pool, t.organizacaoId, (c) => registrar(c, {
    organizacaoId: t.organizacaoId, usuarioId: v.usuarioId, acao: t.acao === 'confirmar' ? 'food_truck.visita_confirmada_por_email' : 'food_truck.visita_cancelada_por_email',
    alvoTipo: 'agendamento', alvoId: v.id, dados: { data: v.data },
  }));
  return { acao: t.acao, visita: v };
}
