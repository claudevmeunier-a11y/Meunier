import { describe, expect, it } from 'vitest';
import { COR_PADRAO_AGENDA, CORES_PADRAO, OPCOES_COR_AGENDA, colorIdGoogle, corFoodTruckDe, validarCoresNaApi } from '../src/servicos/publicacao_agenda/cores';

describe('Agenda Oficial: cor padrão da agenda', () => {
  it('aparece no seletor junto com as 11 cores do Google', () => {
    expect(Object.keys(OPCOES_COR_AGENDA)).toHaveLength(12);
    expect(OPCOES_COR_AGENDA[COR_PADRAO_AGENDA]!.nome).toBe('Cor padrão da agenda');
  });
  it('vai ao Google sem colorId', () => {
    expect(colorIdGoogle(COR_PADRAO_AGENDA)).toBeNull();
    expect(colorIdGoogle('6')).toBe('6');
    expect(corFoodTruckDe({ ...CORES_PADRAO, food_truck_doce: COR_PADRAO_AGENDA }, 'doce')).toBeNull();
  });
  it('não é tratada como cor inexistente na paleta da API', async () => {
    const invalidas = await validarCoresNaApi({ ...CORES_PADRAO, associacao: COR_PADRAO_AGENDA }, async () => ({ 4: {}, 5: {}, 6: {}, 9: {}, 10: {} }));
    expect(invalidas).toEqual([]);
  });
});
