import type { MensagemRecebida } from './food_truck_cadastro_email';

/**
 * Converte o corpo enviado pelo provedor de e-mail em MensagemRecebida.
 * Aceita os nomes de campo do webhook de entrada do Zoho Mail (fromAddress, sender, toAddress,
 * messageId, headers...) e nomes genéricos (from, to, message_id). O mapeamento exato é conferido
 * na ativação, com uma mensagem real de teste. Nunca guarda o corpo da mensagem.
 */
export function mensagemDoProvedor(corpo: unknown): (MensagemRecebida & { para: string[] }) | null {
  if (!corpo || typeof corpo !== 'object') return null;
  const o = corpo as Record<string, unknown>;
  const txt = (...chaves: string[]) => {
    for (const k of chaves) { const v = o[k]; if (typeof v === 'string' && v.trim()) return v.trim(); if (typeof v === 'number') return String(v); }
    return '';
  };
  const de = txt('fromAddress', 'from', 'sender_email', 'senderAddress');
  const mensagemId = txt('messageId', 'message_id', 'messageID', 'id');
  if (!de || !mensagemId) return null;
  const paraBruto = txt('toAddress', 'to', 'recipient', 'deliveredTo');
  const para = paraBruto.toLowerCase().split(/[,;]/).map((s) => s.trim()).filter(Boolean);
  const cabecalhos: Record<string, string> = {};
  const h = o.headers;
  if (h && typeof h === 'object') {
    for (const [k, v] of Object.entries(h as Record<string, unknown>)) if (typeof v === 'string') cabecalhos[k.toLowerCase()] = v;
  }
  const aut = o.authentication ?? o.autenticacao;
  const autenticacao = aut && typeof aut === 'object' ? (aut as MensagemRecebida['autenticacao']) : undefined;
  return { mensagemId, de, nome: txt('sender', 'fromName', 'senderName') || null, para, cabecalhos, autenticacao };
}
