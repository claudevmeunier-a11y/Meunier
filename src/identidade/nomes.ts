/** Nome para saudação: primeiro e último nome (ex.: "Maria Silva Souza" -> "Maria Souza"). */
export function nomeDeBoasVindas(nome: string | null | undefined): string {
  const partes = (nome ?? '').trim().split(/\s+/).filter(Boolean);
  if (partes.length <= 1) return partes[0] ?? '';
  return `${partes[0]} ${partes[partes.length - 1]}`;
}
