import { createHmac, timingSafeEqual } from 'node:crypto';
import type pg from 'pg';
import { comOrganizacao } from '../nucleo/db';
import { urlPublica } from '../site/url_publica';

/**
 * Cardápio em PDF do Food Truck: link público e permanente, assinado (HMAC com chave derivada de MEUNIER_CHAVE_CIFRA).
 * O token identifica só a organização e o fornecedor, e só abre o cardápio (conteúdo público da Agenda Oficial).
 */
function chave(): Buffer {
  const b64 = process.env.MEUNIER_CHAVE_CIFRA;
  if (!b64) throw new Error('MEUNIER_CHAVE_CIFRA ausente');
  return createHmac('sha256', Buffer.from(b64, 'base64')).update('food-truck:cardapio-pdf:v1').digest();
}

export function gerarTokenCardapio(organizacaoId: string, usuarioId: string): string {
  const corpo = Buffer.from(JSON.stringify({ o: organizacaoId, u: usuarioId })).toString('base64url');
  return `${corpo}.${createHmac('sha256', chave()).update(corpo).digest().toString('base64url')}`;
}

export function lerTokenCardapio(token: string): { organizacaoId: string; usuarioId: string } | null {
  const [corpo, assinatura] = token.split('.');
  if (!corpo || !assinatura || token.length > 400) return null;
  const esperada = createHmac('sha256', chave()).update(corpo).digest();
  const recebida = Buffer.from(assinatura, 'base64url');
  if (recebida.length !== esperada.length || !timingSafeEqual(recebida, esperada)) return null;
  try {
    const d = JSON.parse(Buffer.from(corpo, 'base64url').toString('utf8'));
    return typeof d.o === 'string' && typeof d.u === 'string' ? { organizacaoId: d.o, usuarioId: d.u } : null;
  } catch { return null; }
}

export function urlCardapioPdf(organizacaoId: string, usuarioId: string): string {
  return `${urlPublica()}/cardapio/${gerarTokenCardapio(organizacaoId, usuarioId)}`;
}

export async function cardapioPdf(pool: pg.Pool, organizacaoId: string, usuarioId: string): Promise<{ nome: string; dados: Buffer } | null> {
  return comOrganizacao(pool, organizacaoId, async (c) => {
    const l = (await c.query('SELECT cardapio_pdf, cardapio_pdf_nome FROM servicos.fichas_food_truck WHERE organizacao_id = $1 AND usuario_id = $2 AND cardapio_pdf IS NOT NULL', [organizacaoId, usuarioId])).rows[0];
    return l ? { nome: l.cardapio_pdf_nome as string, dados: l.cardapio_pdf as Buffer } : null;
  });
}
