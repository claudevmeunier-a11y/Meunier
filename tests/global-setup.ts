import pg from 'pg';
import { migrar } from '../scripts/migrar.js';

/** Recria a base de testes do zero e aplica todas as migrações. */
export default async function preparar(): Promise<void> {
  const admin = new pg.Client({ connectionString: process.env.DATABASE_ADMIN_URL });
  await admin.connect();
  await admin.query('DROP DATABASE IF EXISTS meunier_test WITH (FORCE)');
  await admin.query('CREATE DATABASE meunier_test');
  await admin.end();
  await migrar(process.env.DATABASE_OWNER_URL!);
}
