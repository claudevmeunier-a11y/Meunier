/** Links de contato comercial gerados a partir do cadastro. Sem dado válido, devolve null (a seção é omitida). */

export const MENSAGEM_WHATSAPP_PADRAO = 'Olá! Vi sua programação na Agenda Oficial Golden Park e gostaria de consultar o cardápio.';

/** Número brasileiro em formato internacional (55 + DDD + número). Aceita com ou sem 55. */
export function whatsappInternacional(numero: string): string | null {
  const d = (numero ?? '').replace(/\D/g, '');
  if (/^55\d{10,11}$/.test(d)) return d;
  if (/^\d{10,11}$/.test(d)) return `55${d}`;
  return null;
}

export function linkWhatsapp(numero: string, mensagem?: string): string | null {
  const n = whatsappInternacional(numero);
  if (!n) return null;
  return mensagem ? `https://wa.me/${n}?text=${encodeURIComponent(mensagem)}` : `https://wa.me/${n}`;
}

/** (17) 99999-0000 */
export function telefoneFormatado(numero: string): string | null {
  const n = whatsappInternacional(numero);
  if (!n) return null;
  const m = /^55(\d{2})(\d{4,5})(\d{4})$/.exec(n)!;
  return `(${m[1]}) ${m[2]}-${m[3]}`;
}

export function linkInstagram(usuario: string | null | undefined): string | null {
  const u = (usuario ?? '').trim().replace(/^@/, '');
  return /^[A-Za-z0-9._]{1,30}$/.test(u) ? `https://www.instagram.com/${u}/` : null;
}

/** Só links https válidos são publicados. */
export function linkSeguro(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const u = new URL(url);
    return u.protocol === 'https:' ? u.toString() : null;
  } catch {
    return null;
  }
}
