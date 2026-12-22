import { describe, expect, it } from 'vitest';
import { vagasRestantes } from '../src/servicos/food_truck_ocupacao';

const capacidade={salgado:2,doce:1,livre:1};
const bloqueado={salgado:0,doce:0,livre:0};

describe('Transição de agendamentos legados',()=>{
  it('não oferece nova visita em dia com cinco compromissos',()=>{
    expect(vagasRestantes(capacidade,{salgado:2,doce:2,livre:1})).toEqual(bloqueado);
  });
  it('a primeira desistência não abre vaga quando ainda há quatro ocupadas',()=>{
    expect(vagasRestantes(capacidade,{salgado:2,doce:1,livre:1})).toEqual(bloqueado);
  });
  it('abre somente a categoria correta quando há capacidade real',()=>{
    expect(vagasRestantes(capacidade,{salgado:1,doce:1,livre:1})).toEqual({salgado:1,doce:0,livre:0});
  });
  it('bloqueia novas visitas quando alguma categoria continua excedida',()=>{
    expect(vagasRestantes(capacidade,{salgado:0,doce:2,livre:1})).toEqual(bloqueado);
  });
  it('mantém as regras normais para dias regulares',()=>{
    expect(vagasRestantes(capacidade,undefined)).toEqual(capacidade);
    expect(vagasRestantes(capacidade,{salgado:2,doce:0,livre:1})).toEqual({salgado:0,doce:1,livre:0});
  });
});
