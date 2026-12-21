import { describe, expect, it } from 'vitest';
import { selecionarDataAgendaFornecedor } from '../src/site/agenda_food_truck_data.js';

describe('seleção inicial da agenda do fornecedor', () => {
  const hoje = '2026-12-21';
  it('abre na data de hoje por padrão e ao navegar para o mês atual', () => {
    expect(selecionarDataAgendaFornecedor(hoje)).toEqual({ ano: 2026, mes: 12, dataSelecionada: hoje });
    expect(selecionarDataAgendaFornecedor(hoje, '2026-12').dataSelecionada).toBe(hoje);
  });
  it('não seleciona hoje em outro mês e respeita a data escolhida', () => {
    expect(selecionarDataAgendaFornecedor(hoje, '2027-01')).toEqual({ ano: 2027, mes: 1, dataSelecionada: null });
    expect(selecionarDataAgendaFornecedor(hoje, undefined, '2027-01-05')).toEqual({ ano: 2027, mes: 1, dataSelecionada: '2027-01-05' });
    expect(selecionarDataAgendaFornecedor(hoje, '2026-12', '2026-12-24').dataSelecionada).toBe('2026-12-24');
  });
  it('permite cancelar a seleção e não abre dias passados ou inválidos', () => {
    expect(selecionarDataAgendaFornecedor(hoje, '2026-12', '').dataSelecionada).toBeNull();
    expect(selecionarDataAgendaFornecedor(hoje, undefined, '2026-12-20').dataSelecionada).toBeNull();
    expect(selecionarDataAgendaFornecedor(hoje, undefined, '2027-02-30').dataSelecionada).toBeNull();
  });
});
