/** Calendário de Mirassol/SP usado nos prazos (Manual de infrações, item 5). Datas em AAAA-MM-DD. */
import { somarDias } from '../painel/datas';

const FIXOS = ['01-01', '04-21', '05-01', '09-07', '09-08', '10-12', '11-02', '11-15', '11-20', '12-25'];

/** Domingo de Páscoa (algoritmo de Meeus/Jones/Butcher). */
function pascoa(ano: number): string {
  const a = ano % 19, b = Math.floor(ano / 100), c = ano % 100;
  const h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
  const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const n = h + l - 7 * m + 114;
  return `${ano}-${String(Math.floor(n / 31)).padStart(2, '0')}-${String((n % 31) + 1).padStart(2, '0')}`;
}

export function diaUtil(data: string): boolean {
  const semana = new Date(`${data}T12:00:00Z`).getUTCDay();
  if (semana === 0 || semana === 6 || FIXOS.includes(data.slice(5))) return false;
  const p = pascoa(Number(data.slice(0, 4)));
  // Carnaval (segunda e terça), Sexta-feira Santa e Corpus Christi.
  return ![-48, -47, -2, 60].some((d) => somarDias(p, d) === data);
}

/** A contagem começa no dia seguinte ao marco. */
export function somarDiasUteis(data: string, dias: number): string {
  let d = data;
  for (let faltam = dias; faltam > 0;) {
    d = somarDias(d, 1);
    if (diaUtil(d)) faltam--;
  }
  return d;
}

/** Horário permitido para mudança no dia, ou null se a data não permite. */
export function horarioDeMudanca(data: string): string | null {
  if (!diaUtil(data)) return null;
  return new Date(`${data}T12:00:00Z`).getUTCDay() === 5 ? '07h00 às 15h00' : '07h00 às 15h30';
}
