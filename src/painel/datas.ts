/** Datas do painel administrativo, sempre no fuso America/Sao_Paulo. */
export const FUSO = 'America/Sao_Paulo';

/** Data de hoje (AAAA-MM-DD) no fuso da associação. */
export function hojeSaoPaulo(agora: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: FUSO, year: 'numeric', month: '2-digit', day: '2-digit' }).format(agora);
}

/** Valida uma data AAAA-MM-DD; devolve null se for inválida. */
export function dataValida(texto: string | undefined | null): string | null {
  if (!texto || !/^\d{4}-\d{2}-\d{2}$/.test(texto)) return null;
  const d = new Date(`${texto}T12:00:00Z`);
  return Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== texto ? null : texto;
}

export function somarDias(iso: string, dias: number): string {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}

/** Os sete dias (domingo a sábado) da semana que contém a data. */
export function semanaDe(iso: string): string[] {
  const inicio = somarDias(iso, -new Date(`${iso}T12:00:00Z`).getUTCDay());
  return Array.from({ length: 7 }, (_, i) => somarDias(inicio, i));
}

/** "Segunda-feira, 14 de dezembro de 2026". */
export function dataPorExtenso(iso: string): string {
  const texto = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
    .format(new Date(`${iso}T12:00:00Z`));
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

/** DD/MM/AAAA. */
export function dataCurta(iso: string): string {
  const [a, m, d] = iso.split('-');
  return `${d}/${m}/${a}`;
}

/** Grade do mês: 6 semanas (42 dias) de domingo a sábado, cobrindo o mês da data. */
export function gradeDoMes(iso: string): string[] {
  const primeiro = `${iso.slice(0, 7)}-01`;
  return Array.from({ length: 42 }, (_, i) => somarDias(semanaDe(primeiro)[0]!, i));
}

/** Soma meses mantendo o dia 1 (para navegar entre meses). */
export function somarMeses(iso: string, meses: number): string {
  const d = new Date(`${iso.slice(0, 7)}-01T12:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + meses);
  return d.toISOString().slice(0, 10);
}

/** "dezembro de 2026". */
export function mesPorExtenso(iso: string): string {
  return new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${iso.slice(0, 7)}-01T12:00:00Z`));
}

/**
 * "Bom dia", "Boa tarde" ou "Boa noite", pela hora de São Paulo — e não pela hora do servidor,
 * que roda em UTC e daria boa noite no meio da tarde.
 */
export function saudacaoSaoPaulo(agora: Date = new Date()): string {
  const hora = Number(new Intl.DateTimeFormat('pt-BR', { timeZone: FUSO, hour: '2-digit', hour12: false }).format(agora));
  if (hora < 12) return 'Bom dia';
  if (hora < 18) return 'Boa tarde';
  return 'Boa noite';
}
