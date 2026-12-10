import 'server-only';
import { criarPool } from './db';
import type pg from 'pg';

let pool: pg.Pool | undefined;

/** Pool único do servidor web, com o papel de aplicação (sujeito a RLS). */
export function obterPool(): pg.Pool {
  if (!pool) {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error('DATABASE_URL não configurada');
    pool = criarPool(url);
  }
  return pool;
}
