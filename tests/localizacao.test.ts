import { describe, expect, it } from 'vitest';
import { linhasEndereco, periodosAtendimento, urlComoChegar } from '../src/site/localizacao.js';
import { CONTEUDO } from '../src/site/conteudo.js';

describe('página de localização', () => {
  it('divide o endereço institucional em linhas, sem perder informação', () => {
    expect(linhasEndereco(CONTEUDO.endereco)).toEqual([
      'Avenida Marginal Rodovia Washington Luís – Sul, 445',
      'Perímetro Urbano',
      'Mirassol – SP',
      'CEP 15135-759',
    ]);
    expect(linhasEndereco('Texto livre sem vírgulas')).toEqual(['Texto livre sem vírgulas']);
  });

  it('organiza o horário institucional e devolve null se o formato mudar', () => {
    expect(periodosAtendimento(CONTEUDO.contato.horario)).toEqual([
      { dias: 'Segunda a sexta-feira', horario: '07h30 às 16h54', fechado: false },
      { dias: 'Sábados, domingos e feriados', horario: null, fechado: true },
    ]);
    expect(periodosAtendimento('Atendimento com hora marcada')).toBeNull();
  });

  it('mantém o destino do Google Maps', () => {
    expect(urlComoChegar('5HM2+75 Mirassol, São Paulo')).toBe('https://www.google.com/maps/dir/?api=1&destination=5HM2%2B75%20Mirassol%2C%20S%C3%A3o%20Paulo');
  });
});
