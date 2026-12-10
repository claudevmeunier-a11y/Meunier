import { readdir, readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import pg from 'pg';

const DIRETORIO = join(dirname(fileURLToPath(import.meta.url)), '..', 'db', 'migrations');

/** Aplica as migrações pendentes, em ordem, cada uma em sua transação. */
export async function migrar(url: string): Promise<string[]> {
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  const aplicadas: string[] = [];
  try {
    await client.query(
      'CREATE TABLE IF NOT EXISTS public.schema_migrations (versao text PRIMARY KEY, aplicado_em timestamptz NOT NULL DEFAULT now())',
    );
    const feitas = new Set((await client.query('SELECT versao FROM public.schema_migrations')).rows.map((r) => r.versao));
    const arquivos = (await readdir(DIRETORIO)).filter((f) => f.endsWith('.sql')).sort();

    for (const arquivo of arquivos) {
      if (feitas.has(arquivo)) continue;
      const sql = await readFile(join(DIRETORIO, arquivo), 'utf8');
      await client.query('BEGIN');
      try {
        await client.query(sql);
        await client.query('INSERT INTO public.schema_migrations (versao) VALUES ($1)', [arquivo]);
        await client.query('COMMIT');
      } catch (erro) {
        await client.query('ROLLBACK');
        throw new Error(`Falha em ${arquivo}: ${(erro as Error).message}`);
      }
      aplicadas.push(arquivo);
    }

    // Senhas dos papéis de serviço vêm do ambiente, nunca do repositório.
    const senhas: [string, string | undefined][] = [
      ['meunier_app', process.env.MEUNIER_APP_SENHA],
      ['meunier_plataforma', process.env.MEUNIER_PLATAFORMA_SENHA],
    ];
    for (const [papel, senha] of senhas) {
      if (senha) await client.query(`ALTER ROLE ${papel} WITH LOGIN PASSWORD '${senha.replace(/'/g, "''")}'`);
    }
  } finally {
    await client.end();
  }
  return aplicadas;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const url = process.env.DATABASE_OWNER_URL;
  if (!url) {
    console.error('Defina DATABASE_OWNER_URL');
    process.exit(1);
  }
  migrar(url)
    .then((a) => console.log(a.length ? `Aplicadas: ${a.join(', ')}` : 'Nenhuma migração pendente'))
    .catch((erro) => {
      console.error(erro);
      process.exit(1);
    });
}
