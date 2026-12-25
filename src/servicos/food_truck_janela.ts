/** Datas civis no fuso da associação; sem dependência do relógio do navegador. */
export const regrasOficiaisAtivas = (hoje: string, desde?: string | null): boolean => Boolean(desde && hoje >= desde);

export function somarDias(data: string, dias: number): string {
  const d = new Date(data + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0,10);
}

export function dataCivilValida(data: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) return false;
  const d = new Date(data + 'T00:00:00Z');
  return Number.isFinite(d.getTime()) && d.toISOString().slice(0,10) === data;
}

export function fimGeracaoFixa(hoje: string, desde?: string | null): string {
  return regrasOficiaisAtivas(hoje, desde) ? hoje.slice(0,4) + '-12-31' : somarDias(hoje, 56);
}

/** Antecedência máxima do fornecedor avulso. A tela de Regras de uso mostra este mesmo número. */
export const DIAS_ANTECEDENCIA = 30;

export function motivoJanelaFornecedor(hoje: string, data: string, modalidade: string, desde?: string | null): string | null {
  if (!dataCivilValida(data)) return 'Data inválida.';
  if (!regrasOficiaisAtivas(hoje, desde)) return null;
  if (modalidade === 'semanal' || modalidade === 'quinzenal') return 'Sua agenda fixa é administrada pela associação. Para alterações, entre em contato com a administração.';
  if (data < hoje) return 'Não é possível agendar visitas em datas passadas.';
  if (data > somarDias(hoje, DIAS_ANTECEDENCIA)) return `Fornecedores avulsos podem agendar com até ${DIAS_ANTECEDENCIA} dias de antecedência.`;
  return null;
}
