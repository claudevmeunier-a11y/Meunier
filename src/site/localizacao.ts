/**
 * Formatação da página de Localização a partir dos dados institucionais do site (conteúdo publicado).
 * Nada é duplicado: endereço e horário vêm do mesmo texto usado no restante do site.
 * Se o texto não seguir o formato esperado, a página mostra o original, sem perder informação.
 */

/** "Avenida X – Sul, 445, Perímetro Urbano, Mirassol/SP, CEP 15135-759" → linhas equilibradas. */
export function linhasEndereco(texto: string): string[] {
  const partes = texto.split(',').map((p) => p.trim()).filter(Boolean);
  const linhas: string[] = [];
  for (const p of partes) {
    // O número fica na mesma linha do logradouro.
    if (/^\d+[A-Za-z]?$/.test(p) && linhas.length) linhas[linhas.length - 1] += `, ${p}`;
    else linhas.push(p.replace(/^([^/]+)\/([A-Z]{2})$/, '$1 – $2'));
  }
  return linhas.length ? linhas : [texto];
}

const DIAS: Record<string, string> = {
  'seg a sex': 'Segunda a sexta-feira',
  'seg a sáb': 'Segunda a sábado',
  'sáb, dom e feriados': 'Sábados, domingos e feriados',
  'sáb e dom': 'Sábados e domingos',
};

export interface PeriodoAtendimento { dias: string; horario: string | null; fechado: boolean }

/** "Seg a sex 07h30 às 16h54 · Sáb, dom e feriados fechado" → períodos. Null se o formato não for reconhecido. */
export function periodosAtendimento(texto: string): PeriodoAtendimento[] | null {
  const periodos = texto.split('·').map((p) => p.trim()).filter(Boolean).map((p) => {
    const aberto = p.match(/^(.+?)\s+(\d{1,2}h\d{2}\s+às\s+\d{1,2}h\d{2})$/i);
    if (aberto) return { dias: aberto[1]!, horario: aberto[2]!, fechado: false };
    const fechado = p.match(/^(.+?)\s+fechado$/i);
    if (fechado) return { dias: fechado[1]!, horario: null, fechado: true };
    return null;
  });
  if (!periodos.length || periodos.some((p) => p === null)) return null;
  return (periodos as PeriodoAtendimento[]).map((p) => ({ ...p, dias: DIAS[p.dias.toLowerCase()] ?? p.dias }));
}

/** Rota no Google Maps: no celular abre o aplicativo de navegação quando instalado. */
export function urlComoChegar(destino: string): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destino)}`;
}
