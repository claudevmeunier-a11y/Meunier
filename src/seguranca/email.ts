import 'server-only';

/**
 * Envio de e-mail transacional pela API do Resend (plano gratuito).
 * A chave vem de RESEND_API_KEY e nunca fica no repositório.
 */
/** Aviso interno sem dados pessoais: só protocolo e unidade. Falha de envio não derruba a ação. */
export async function avisarSetor(destinoVar: 'MEUNIER_EMAIL_ADMIN' | 'MEUNIER_EMAIL_OBRAS', p: { assunto: string; texto: string }): Promise<void> {
  const para = process.env[destinoVar];
  if (!para) return;
  try {
    await enviarEmail({ para, assunto: p.assunto, texto: p.texto });
  } catch {
    // registrado apenas no fluxo chamador, se necessário
  }
}

/** `html` é opcional: quando vem, o e-mail vai com as duas versões (o texto continua como alternativa). */
export async function enviarEmail(p: { para: string; assunto: string; texto: string; html?: string; idempotencia?: string }): Promise<void> {
  const chave = process.env.RESEND_API_KEY;
  const remetente = process.env.MEUNIER_EMAIL_REMETENTE;
  if (!chave || !remetente) throw new Error('Envio de e-mail não configurado (RESEND_API_KEY e MEUNIER_EMAIL_REMETENTE)');
  const resposta = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${chave}`, 'Content-Type': 'application/json', ...(p.idempotencia ? { 'Idempotency-Key': p.idempotencia } : {}) },
    ...(p.idempotencia ? { signal: AbortSignal.timeout(8000) } : {}),
    body: JSON.stringify({ from: remetente, to: [p.para], subject: p.assunto, text: p.texto, ...(p.html ? { html: p.html } : {}) }),
  });
  if (!resposta.ok) throw new Error(`Falha no envio de e-mail (${resposta.status})`);
}
