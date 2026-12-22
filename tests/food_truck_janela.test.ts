import { describe, expect, it } from 'vitest';
import { dataCivilValida, fimGeracaoFixa, motivoJanelaFornecedor } from '../src/servicos/food_truck_janela';
describe('janela oficial do food truck', () => {
  it('fica inativa antes do início', () => expect(motivoJanelaFornecedor('2026-12-21','2027-02-01','avulso','2027-01-01')).toBeNull());
  it('mantém a geração anterior sem data oficial', () => expect(fimGeracaoFixa('2026-12-21')).toBe('2027-02-15'));
  it('gera até o último dia do ano civil', () => expect(fimGeracaoFixa('2027-01-01','2027-01-01')).toBe('2027-12-31'));
  it('renova o horizonte no próximo ano civil', () => expect(fimGeracaoFixa('2028-01-01','2027-01-01')).toBe('2028-12-31'));
  it('aceita até 30 dias futuros', () => expect(motivoJanelaFornecedor('2027-01-01','2027-01-31','avulso','2027-01-01')).toBeNull());
  it('bloqueia o 31º dia', () => expect(motivoJanelaFornecedor('2027-01-01','2027-02-01','avulso','2027-01-01')).not.toBeNull());
  it('bloqueia data passada', () => expect(motivoJanelaFornecedor('2027-01-01','2026-12-31','avulso','2027-01-01')).not.toBeNull());
  it.each(['semanal','quinzenal'])('reserva %s só pela administração', (m) => expect(motivoJanelaFornecedor('2027-01-01','2027-01-02',m,'2027-01-01')).not.toBeNull());
  it('rejeita data inexistente', () => expect(dataCivilValida('2027-02-30')).toBe(false));
});
