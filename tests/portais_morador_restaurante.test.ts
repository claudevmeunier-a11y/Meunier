import { describe,it,expect } from 'vitest';
import { destinoInicial } from '../src/site/perfil-inicial';
import { podeConsultarAgendaOficial, podeAvaliarAgendaOficial, ocultarEspeciaisNaAgenda, podeConsultarAgendaInterna } from '../src/painel/agenda-acesso';
import { validarAvaliacao } from '../src/servicos/avaliacoes-agenda';
describe('acessos unificados',()=>{
 it('encaminha conforme permissões e não conforme a página escolhida',()=>{
 expect(destinoInicial(new Set(['portal.acessar','agenda.ver']))).toBe('/portal/eventos');
 expect(destinoInicial(new Set(['restaurante.gerenciar','agenda.ver']))).toBe('/portal/restaurante');
 expect(destinoInicial(new Set(['food_truck.agendar']))).toBe('/portal/food-truck');
 expect(destinoInicial(new Set(['portal.acessar','agenda.ver','cadastro.gerenciar']))).toBe('/admin/painel');
 expect(destinoInicial(new Set())).toBe('/portal');
 });
 it('valida notas e identificador',()=>{
 const id='12345678-1234-1234-1234-123456789012';
 expect(()=>validarAvaliacao('evento',id,5,'ótimo')).not.toThrow();
 expect(()=>validarAvaliacao('evento',id,0,'')).toThrow();
 expect(()=>validarAvaliacao('evento',id,6,'')).toThrow();
 expect(()=>validarAvaliacao('google',id,3,'')).toThrow();
 expect(()=>validarAvaliacao('food_truck',id,3,'a'.repeat(1001))).toThrow();
 });
});

describe('agenda oficial compartilhada',()=>{
 it('permite consulta de moradores, restaurante e food truck sem ampliar acesso administrativo',()=>{
   const morador=new Set(['portal.acessar','agenda.ver']);
   const restaurante=new Set(['restaurante.gerenciar','agenda.ver']);
   const fornecedor=new Set(['food_truck.agendar']);
   for(const p of [morador,restaurante,fornecedor])expect(podeConsultarAgendaOficial(p)).toBe(true);
   expect(podeConsultarAgendaOficial(new Set())).toBe(false);
   expect(podeConsultarAgendaOficial(new Set(['portal.acessar']))).toBe(false);
   expect(podeConsultarAgendaOficial(new Set(['agenda.ver']))).toBe(false);
   expect(podeAvaliarAgendaOficial(morador)).toBe(true);
   for(const p of [morador,restaurante,fornecedor])expect(podeConsultarAgendaInterna(p)).toBe(false);
   expect(podeConsultarAgendaInterna(new Set(['agenda.ver','cadastro.gerenciar']))).toBe(true);
   expect(podeConsultarAgendaInterna(new Set(['agenda.ver','sistema.configurar']))).toBe(true);
   expect(podeAvaliarAgendaOficial(restaurante)).toBe(false);
   expect(podeAvaliarAgendaOficial(fornecedor)).toBe(false);
   expect(ocultarEspeciaisNaAgenda(fornecedor)).toBe(true);
   expect(ocultarEspeciaisNaAgenda(morador)).toBe(false);
   expect(ocultarEspeciaisNaAgenda(restaurante)).toBe(false);
 });
});
