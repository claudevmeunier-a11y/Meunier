import type pg from 'pg';
import { ErroValidacao } from '../nucleo/erros';

/** Nome usado na saudação: o apelido escolhido pela pessoa; sem apelido, primeiro e último nome (ex.: "Maria Souza"). */
export function nomeDeBoasVindas(nome: string | null | undefined, apelido?: string | null): string {
  const escolhido = (apelido ?? '').trim();
  if (escolhido) return escolhido;
  const partes = (nome ?? '').trim().split(/\s+/).filter(Boolean);
  if (partes.length <= 1) return partes[0] ?? '';
  return `${partes[0]} ${partes[partes.length - 1]}`;
}

/** Grava o apelido de quem está logado. Vazio limpa o campo. Só letras, números, espaço, apóstrofo e hífen. */
export async function salvarApelido(pool: pg.Pool, usuarioId: string, valor: string): Promise<void> {
  const limpo = valor.trim().replace(/\s+/g, ' ');
  if (limpo.length > 40) throw new ErroValidacao('O apelido pode ter até 40 caracteres');
  if (limpo && !/^[\p{L}\p{N} '\-]+$/u.test(limpo)) throw new ErroValidacao('Use só letras, números, espaço, apóstrofo ou hífen no apelido');
  await pool.query('UPDATE identidade.usuarios SET apelido = $2 WHERE id = $1', [usuarioId, limpo || null]);
}
