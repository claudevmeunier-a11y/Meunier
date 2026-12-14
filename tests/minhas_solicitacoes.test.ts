import { describe, expect, it } from 'vitest';
import { situacaoDe } from '../src/servicos/minhas_solicitacoes.js';

describe('situação das solicitações do morador', () => {
  it('aprovada vira concluída e recusada vira recusada', () => {
    expect(situacaoDe('aprovada', 0)).toBe('concluida');
    expect(situacaoDe('recusada', 0)).toBe('recusada');
  });
  it('aberta sem pendência fica em análise', () => {
    expect(situacaoDe('aberta', 0)).toBe('analise');
  });
  it('aberta com pendência aberta vira pendência', () => {
    expect(situacaoDe('aberta', 2)).toBe('pendencia');
  });
});
