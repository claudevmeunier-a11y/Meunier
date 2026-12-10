import { describe, expect, it, beforeAll } from 'vitest';
import { base32Codificar, base32Decodificar, codigo, verificarCodigo } from '../src/seguranca/totp.js';
import { cifrar, decifrar } from '../src/seguranca/cripto.js';

describe('TOTP (RFC 6238)', () => {
  // Vetor de teste da RFC 6238, SHA-1, segredo ASCII "12345678901234567890", instante 59 s.
  const segredo = base32Codificar(Buffer.from('12345678901234567890'));

  it('codifica o segredo em base32 conforme o vetor', () => {
    expect(segredo).toBe('GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ');
    expect(base32Decodificar(segredo).toString()).toBe('12345678901234567890');
  });

  it('gera o código esperado (6 dígitos) no instante 59 s', () => {
    expect(codigo(segredo, 59_000)).toBe('287082');
  });

  it('aceita código da janela adjacente e rejeita entradas inválidas', () => {
    expect(verificarCodigo(segredo, '287082', 59_000)).toBe(true);
    expect(verificarCodigo(segredo, '287082', 59_000 + 30_000)).toBe(true);
    expect(verificarCodigo(segredo, '287082', 59_000 + 120_000)).toBe(false);
    expect(verificarCodigo(segredo, 'abcdef', 59_000)).toBe(false);
  });
});

describe('cifra de dados sensíveis', () => {
  beforeAll(() => {
    process.env.MEUNIER_CHAVE_CIFRA = Buffer.alloc(32, 7).toString('base64');
  });

  it('cifra e decifra; o texto cifrado não revela o original', () => {
    const c = cifrar('JBSWY3DPEHPK3PXP');
    expect(c).not.toContain('JBSWY3DPEHPK3PXP');
    expect(decifrar(c)).toBe('JBSWY3DPEHPK3PXP');
  });

  it('detecta adulteração do texto cifrado', () => {
    const partes = cifrar('dado').split(':');
    const ct = Buffer.from(partes[3], 'base64');
    ct[0] ^= 1;
    partes[3] = ct.toString('base64');
    expect(() => decifrar(partes.join(':'))).toThrow();
  });
});
