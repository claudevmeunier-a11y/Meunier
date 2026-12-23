/** A agenda oficial é consulta da programação publicada; não concede permissões administrativas. */
export function podeConsultarAgendaOficial(p: ReadonlySet<string>): boolean {
  return (p.has('agenda.ver') && (p.has('portal.acessar') || p.has('restaurante.gerenciar'))) || p.has('food_truck.agendar');
}
export function podeAvaliarAgendaOficial(p: ReadonlySet<string>): boolean {
  return p.has('portal.acessar') && p.has('agenda.ver');
}
/** Fornecedores especiais não aparecem no portal dos food trucks. */
export function ocultarEspeciaisNaAgenda(p: ReadonlySet<string>): boolean {
  return p.has('food_truck.agendar') && !p.has('portal.acessar') && !p.has('restaurante.gerenciar');
}

export function podeConsultarAgendaInterna(p: ReadonlySet<string>): boolean {
  return p.has('agenda.ver') && (p.has('cadastro.gerenciar') || p.has('sistema.configurar'));
}
/** Expressão fixa usada na consulta, na foto e na avaliação; sem classificação, não publica. */
export const EVENTO_PUBLICO_SQL = "(r.id IS NULL AND coalesce(to_jsonb(e)->>'visibilidade','interno')='publico' OR r.id IS NOT NULL AND r.estado='publicado')";
