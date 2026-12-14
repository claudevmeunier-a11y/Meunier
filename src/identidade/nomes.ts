import type pg from 'pg';
import { ErroValidacao } from '../nucleo/erros';

/** Nome usado na saudação: primeiro e último nome (ex.: "Maria Souza"). */
export function nomeDeBoasVindas(nome: string | null | undefined): string {
  const semParenteses = (nome ?? '').replace(/[()]/g, ' ');
  const partes = semParenteses.trim().split(/\s+/).filter(Boolean);
  if (partes.length <= 1) return partes[0] ?? '';
  return `${partes[0]} ${partes[partes.length - 1]}`;
}

/** Nome da conta logada para a saudação, igual em todos os perfis. */
export async function nomeDeBoasVindasDaConta(pool: pg.Pool, usuarioId: string): Promise<string> {
  const r = await pool.query('SELECT nome FROM identidade.usuarios WHERE id = $1', [usuarioId]);
  return nomeDeBoasVindas(r.rows[0]?.nome as string | undefined);
}

/** Grava o apelido de quem está logado. Vazio limpa o campo. Só letras, números, espaço, apóstrofo e hífen. */
export async function salvarApelido(pool: pg.Pool, usuarioId: string, valor: string): Promise<void> {
  const limpo = valor.trim().replace(/\s+/g, ' ');
  if (limpo.length > 40) throw new ErroValidacao('O apelido pode ter até 40 caracteres');
  if (limpo && !/^[\p{L}\p{N} '\-]+$/u.test(limpo)) throw new ErroValidacao('Use só letras, números, espaço, apóstrofo ou hífen no apelido');
  await pool.query('UPDATE identidade.usuarios SET apelido = $2 WHERE id = $1', [usuarioId, limpo || null]);
}
