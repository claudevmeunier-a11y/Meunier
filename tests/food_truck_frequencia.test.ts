import { describe, expect, it } from 'vitest';
import { validarFrequenciaVagaFixa } from '../src/servicos/food_truck_vagas_fixas';
const base = { usuarioId: 'teste', diaSemana: 7, categoria: 'salgado' as const };
describe('frequência da vaga fixa', () => {
  it('mantém o padrão semanal', () => expect(validarFrequenciaVagaFixa(base)).toEqual({ frequencia: 1, referencia: null }));
  it('aceita uma referência quinzenal no dia da semana escolhido', () => expect(validarFrequenciaVagaFixa({ ...base, frequenciaSemanas: 2, dataReferencia: '2027-02-14' })).toEqual({ frequencia: 2, referencia: '2027-02-14' }));
  it('rejeita quinzenal sem referência', () => expect(() => validarFrequenciaVagaFixa({ ...base, frequenciaSemanas: 2 })).toThrow());
  it('rejeita data em dia diferente', () => expect(() => validarFrequenciaVagaFixa({ ...base, frequenciaSemanas: 2, dataReferencia: '2027-02-15' })).toThrow());
  it('rejeita data inexistente', () => expect(() => validarFrequenciaVagaFixa({ ...base, frequenciaSemanas: 2, dataReferencia: '2027-02-30' })).toThrow());
});
