import { describe, expect, it } from 'vitest';
import { CRITERIOS_DOCUMENTO, preAnalisarDocumento, type ArquivoPreAnalise } from '../src/servicos/pre_analise.js';

const arquivo: ArquivoPreAnalise = { tipo: 'documento_posse', dados: Buffer.from('%PDF-teste') };

describe('pré-análise do documento', () => {
  it('repassa a recomendação do analisador', async () => {
    const r = await preAnalisarDocumento(async () => ({ recomendacao: 'aceitar', motivos: ['Matrícula legível'] }), arquivo);
    expect(r).toEqual({ recomendacao: 'aceitar', motivos: ['Matrícula legível'] });
  });

  it('se o analisador falhar, o documento vai para análise humana', async () => {
    const r = await preAnalisarDocumento(async () => { throw new Error('fora do ar'); }, arquivo);
    expect(r.recomendacao).toBe('revisar');
  });

  it('resposta com recomendação inválida vira revisão humana', async () => {
    const r = await preAnalisarDocumento(async () => ({ recomendacao: 'autoaprovar' as never, motivos: [] }), arquivo);
    expect(r.recomendacao).toBe('revisar');
  });

  it('limita a 10 motivos e converte para texto', async () => {
    const motivos = Array.from({ length: 15 }, (_, i) => i);
    const r = await preAnalisarDocumento(async () => ({ recomendacao: 'reprovar', motivos: motivos as never }), arquivo);
    expect(r.motivos).toHaveLength(10);
    expect(r.motivos[0]).toBe('0');
  });
});

describe('critérios do documento', () => {
  it('exige assinatura em todos os campos, todas as páginas e reconhecimento em cartório', () => {
    expect([...CRITERIOS_DOCUMENTO]).toEqual([
      'assinado em todos os campos que exigem assinatura',
      'todas as páginas listadas e identificadas',
      'reconhecimento de firma em cartório presente',
    ]);
  });
});
