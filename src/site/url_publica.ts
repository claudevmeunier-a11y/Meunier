/**
 * Endereço público do site, usado nos links dos e-mails e das automações.
 *
 * Em pré-visualização (homologação) o endereço muda a cada ramo, então vale o da própria
 * pré-visualização que a Vercel informa em VERCEL_URL. Assim um teste nunca manda o morador
 * ou o fornecedor para a produção, e os links assinados continuam válidos, porque são
 * conferidos com a chave de cifra do mesmo ambiente.
 */
export const URL_SITE_PADRAO = 'https://www.goldenpark.eco.br';

export function urlPublica(): string {
  const vercel = (process.env.VERCEL_URL ?? '').trim();
  if (process.env.VERCEL_ENV === 'preview' && vercel) return `https://${vercel.replace(/^https?:\/\//, '').replace(/\/+$/, '')}`;
  const u = (process.env.MEUNIER_URL_PUBLICA ?? '').trim().replace(/\/+$/, '');
  return /^https:\/\//.test(u) ? u : URL_SITE_PADRAO;
}
