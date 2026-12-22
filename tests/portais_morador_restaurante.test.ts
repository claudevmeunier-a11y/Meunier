import { describe,it,expect } from 'vitest';
import { destinoInicial } from '../src/site/perfil-inicial';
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
