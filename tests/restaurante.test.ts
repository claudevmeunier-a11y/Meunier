import { describe, expect, it } from 'vitest';
import { dadosEventoDoFormulario, dadosFichaDoFormulario } from '../src/servicos/restaurante.js';

function fd(campos: Record<string, string>): FormData {
  const f = new FormData();
  for (const [k, v] of Object.entries(campos)) f.set(k, v);
  return f;
}

const fichaValida = {
  nomeFantasia: 'Restaurante Exemplo',
  razaoSocial: 'Exemplo Alimentos Ltda',
  cnpj: '12.345.678/0001-90',
  responsavelNome: 'Pessoa Sintética',
  whatsapp: '(19) 99999-0000',
};

describe('cadastro do restaurante', () => {
  it('aceita dados válidos e limpa a formatação do CNPJ e do WhatsApp', () => {
    const f = dadosFichaDoFormulario(fd(fichaValida));
    expect(f.cnpj).toBe('12345678000190');
    expect(f.whatsapp).toBe('19999990000');
    expect(f.telefone).toBeNull();
  });

  it('recusa CNPJ com menos de 14 números', () => {
    expect(() => dadosFichaDoFormulario(fd({ ...fichaValida, cnpj: '1234' }))).toThrow('O CNPJ deve ter 14 números.');
  });

  it('recusa WhatsApp sem DDD', () => {
    expect(() => dadosFichaDoFormulario(fd({ ...fichaValida, whatsapp: '99999' }))).toThrow('WhatsApp');
  });
});

const eventoValido = {
  titulo: 'Noite Italiana',
  categoria: 'jantar_tematico',
  data: '2026-12-20',
  horaInicio: '19:00',
  horaFim: '23:00',
};

describe('evento do restaurante (rascunho)', () => {
  it('aceita evento válido e trata a reserva como marcação', () => {
    const e = dadosEventoDoFormulario(fd({ ...eventoValido, precisaReserva: 'on', valorPessoa: '89,90' }));
    expect(e.precisaReserva).toBe(true);
    expect(e.valorPessoa).toBeCloseTo(89.9);
  });

  it('recusa término antes do início', () => {
    expect(() => dadosEventoDoFormulario(fd({ ...eventoValido, horaFim: '18:00' }))).toThrow('término');
  });

  it('recusa categoria fora da lista', () => {
    expect(() => dadosEventoDoFormulario(fd({ ...eventoValido, categoria: 'inventada' }))).toThrow('categoria');
  });

  it('recusa valor negativo', () => {
    expect(() => dadosEventoDoFormulario(fd({ ...eventoValido, valorPessoa: '-5' }))).toThrow('Valor');
  });
});
