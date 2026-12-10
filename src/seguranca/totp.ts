import { createHmac, randomBytes } from 'node:crypto';

// TOTP (RFC 6238), SHA-1, 6 dígitos, passo de 30 s.
const ALFABETO = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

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

export function codigo(segredo: string, instanteMs: number, passo = 30, digitos = 6): string {
  const contador = Math.floor(instanteMs / 1000 / passo);
  const b = Buffer.alloc(8);
  b.writeBigUInt64BE(BigInt(contador));
  const h = createHmac('sha1', base32Decodificar(segredo)).update(b).digest();
  const off = h[h.length - 1] & 0x0f;
  const binario = ((h[off] & 0x7f) << 24) | (h[off + 1] << 16) | (h[off + 2] << 8) | h[off + 3];
  return String(binario % 10 ** digitos).padStart(digitos, '0');
}

export function verificarCodigo(segredo: string, entrada: string, instanteMs = Date.now(), janela = 1): boolean {
  if (!/^\d{6}$/.test(entrada)) return false;
  for (let i = -janela; i <= janela; i++) {
    if (codigo(segredo, instanteMs + i * 30_000) === entrada) return true;
  }
  return false;
}
