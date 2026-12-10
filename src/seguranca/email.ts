import 'server-only';

/**
 * Envio de e-mail transacional pela API do Resend (plano gratuito).
 * A chave vem de RESEND_API_KEY e nunca fica no repositório.
 */
export async function enviarEmail(p: { para: string; assunto: string; texto: string }): Promise<void> {
  const chave = process.env.RESEND_API_KEY;
  const remetente = process.env.MEUNIER_EMAIL_REMETENTE;
  if (!chave || !remetente) throw new Error('Envio de e-mail não configurado (RESEND_API_KEY e MEUNIER_EMAIL_REMETENTE)');
  const resposta = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${chave}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: remetente, to: [p.para], subject: p.assunto, text: p.texto }),
  });
  if (!resposta.ok) throw new Error(`Falha no envio de e-mail (${resposta.status})`);
}
