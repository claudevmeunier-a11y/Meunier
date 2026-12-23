import { itensDoMenu } from './areas';
export function perfilInicial(p: ReadonlySet<string>): 'administracao' | 'food_truck' | 'restaurante' | 'morador' | 'portal' {
  if (p.has('sistema.configurar') || itensDoMenu(p).some(a => a.grupo === 'Administração')) return 'administracao';
  if (!p.has('portal.acessar') && p.has('food_truck.agendar')) return 'food_truck';
  if (!p.has('portal.acessar') && p.has('restaurante.gerenciar')) return 'restaurante';
  if (p.has('portal.acessar') && p.has('agenda.ver')) return 'morador';
  return 'portal';
}
export function destinoInicial(p: ReadonlySet<string>): string {
  return {administracao:'/admin/painel', food_truck:'/portal/food-truck', restaurante:'/portal/restaurante', morador:'/portal/eventos', portal:'/portal'}[perfilInicial(p)];
}
