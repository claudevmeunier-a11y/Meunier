import { describe, expect, it } from 'vitest';
import { cifrarBytes, decifrarBytes } from '../src/seguranca/cripto';

describe('cifra binária de documentos', () => {
  const original = Buffer.from('%PDF-1.4 conteúdo de teste sintético');

  it('cifra e decifra devolvendo o conteúdo original', () => {
    const cifrado = cifrarBytes(original);
    expect(cifrado.equals(original)).toBe(false);
    expect(decifrarBytes(cifrado).equals(original)).toBe(true);
  });

  it('usa IV aleatório: duas cifras do mesmo arquivo são diferentes', () => {
    expect(cifrarBytes(original).equals(cifrarBytes(original))).toBe(false);
  });

  it('detecta adulteração do conteúdo cifrado', () => {
    const cifrado = cifrarBytes(original);
    cifrado[cifrado.length - 1] ^= 0xff;
    expect(() => decifrarBytes(cifrado)).toThrow();
  });

  it('recusa formato desconhecido', () => {
    expect(() => decifrarBytes(Buffer.from('nao-cifrado'))).toThrow('formato');
  });
});
