import { createHmac, randomBytes } from 'node:crypto';

// TOTP (RFC 6238), SHA-1, 6 dígitos, passo de 30 s.
const ALFABETO = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const PASSO_SEGUNDOS = 30;

export function base32Codificar(buf: Buffer): string {
  let bits = 0;
  let valor = 0;
  let saida = '';
  for (const byte of buf) {
    valor = (valor << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      saida += ALFABETO[(valor >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) saida += ALFABETO[(valor << (5 - bits)) & 31];
  return saida;
}

export function base32Decodificar(texto: string): Buffer {
  let bits = 0;
  let valor = 0;
  const saida: number[] = [];
  for (const ch of texto.replace(/=+$/, '').toUpperCase()) {
    const idx = ALFABETO.indexOf(ch);
    if (idx < 0) throw new Error('base32 inválido');
    valor = (valor << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      saida.push((valor >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(saida);
}

export function novoSegredo(): string {
  return base32Codificar(randomBytes(20));
}

/** Número do passo de tempo (contador) para o instante informado. */
export function passoDoInstante(instanteMs: number): number {
  return Math.floor(instanteMs / 1000 / PASSO_SEGUNDOS);
}

export function codigo(segredo: string, instanteMs: number, digitos = 6): string {
  const b = Buffer.alloc(8);
  b.writeBigUInt64BE(BigInt(passoDoInstante(instanteMs)));
  const h = createHmac('sha1', base32Decodificar(segredo)).update(b).digest();
  const off = h[h.length - 1] & 0x0f;
  const binario = ((h[off] & 0x7f) << 24) | (h[off + 1] << 16) | (h[off + 2] << 8) | h[off + 3];
  return String(binario % 10 ** digitos).padStart(digitos, '0');
}

/** Devolve o passo que validou o código (para bloquear reuso), ou null se inválido. */
export function passoDoCodigo(segredo: string, entrada: string, instanteMs = Date.now(), janela = 1): number | null {
  if (!/^\d{6}$/.test(entrada)) return null;
  const base = passoDoInstante(instanteMs);
  for (let i = -janela; i <= janela; i++) {
    const passo = base + i;
    if (codigo(segredo, passo * PASSO_SEGUNDOS * 1000) === entrada) return passo;
  }
  return null;
}

export function verificarCodigo(segredo: string, entrada: string, instanteMs = Date.now(), janela = 1): boolean {
  return passoDoCodigo(segredo, entrada, instanteMs, janela) !== null;
}
