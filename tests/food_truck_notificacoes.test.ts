import { describe, it, expect } from 'vitest';
import { comporNotificacaoFoodTruck } from '../src/servicos/food_truck_notificacoes';
const base = { id:'teste', destino:'administracao' as const, itens:['Ficha cadastral atualizada'], email:'adm@example.com', nome:'Fornecedor de teste', tentativas:1 };
describe('mensagens de alterações Food Truck', () => {
  it('encaminha ao e-mail institucional e ao portal administrativo', () => {
    const m=comporNotificacaoFoodTruck(base);
    expect(m?.para).toBe(base.email);
    expect(m?.texto).toContain('/admin/food-truck/fornecedores');
  });
  it('comunica o fornecedor quando a administração cancela', () => {
    const m=comporNotificacaoFoodTruck({...base,destino:'fornecedor',itens:['Visita cancelada: 07/01/2027'],email:'fornecedor@example.com'});
    expect(m?.para).toBe('fornecedor@example.com');
    expect(m?.texto).toContain('Visita cancelada: 07/01/2027');
    expect(m?.texto).toContain('/portal/food-truck');
  });
  it('não envia para endereço provisório ou ausente', () => {
    expect(comporNotificacaoFoodTruck({...base,email:'sem@cadastro.invalid'})).toBeNull();
    expect(comporNotificacaoFoodTruck({...base,email:null})).toBeNull();
  });
  it('usa a mesma chave em nova tentativa', () => expect(comporNotificacaoFoodTruck(base)?.idempotencia).toBe('food-truck-notificacao-teste'));
});
