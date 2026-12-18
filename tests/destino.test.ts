import { describe, expect, it } from 'vitest';
import { destinoSeguro } from '../src/site/destino.js';

describe('destino após o login', () => {
  it('aceita caminhos internos', () => {
    expect(destinoSeguro('/portal')).toBe('/portal');
    expect(destinoSeguro('/admin/comunicados')).toBe('/admin/comunicados');
  });
  it('recusa endereços externos e truques de barra', () => {
    expect(destinoSeguro('https://evil.invalid')).toBe('/admin/configuracoes/conteudo');
    expect(destinoSeguro('//evil.invalid')).toBe('/admin/configuracoes/conteudo');
    expect(destinoSeguro('/\\evil.invalid')).toBe('/admin/configuracoes/conteudo');
    expect(destinoSeguro(undefined)).toBe('/admin/configuracoes/conteudo');
  });
});
