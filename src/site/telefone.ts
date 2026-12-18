/** Formata telefone brasileiro como "17 9 96022503" (DDD, 9 e o número); fixo: "17 32221234". */
export function formatarTelefone(valor: string): string {
  const d = valor.replace(/\D/g, '').slice(0, 11);
  if (d.length <= 2) return d;
  if (d.length === 11 || (d.length > 2 && d[2] === '9' && d.length > 3)) return `${d.slice(0, 2)} ${d[2]} ${d.slice(3)}`.trim();
  return `${d.slice(0, 2)} ${d.slice(2)}`;
}
