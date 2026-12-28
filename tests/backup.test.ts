import { mkdtemp, readdir, readFile, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bancos, fecharBancos, novaOrganizacao } from './apoio.js';

const exec = promisify(execFile);
const RAIZ = join(import.meta.dirname, '..');
const URL_RESTAURACAO = process.env.DATABASE_ADMIN_URL!.replace(/\/postgres$/, '/meunier_restauracao');

async function contagens(url: string) {
  const c = new pg.Client({ connectionString: url });
  await c.connect();
  try {
    const org = await c.query('SELECT count(*)::int AS n FROM plataforma.organizacoes');
    const aud = await c.query('SELECT count(*)::int AS n FROM auditoria.eventos');
    const usr = await c.query('SELECT count(*)::int AS n FROM identidade.usuarios');
    return { organizacoes: org.rows[0].n, auditoria: aud.rows[0].n, usuarios: usr.rows[0].n };
  } finally {
    await c.end();
  }
}

describe('backup e restauração', () => {
  let dir: string;

  beforeAll(async () => {
    await novaOrganizacao();
    dir = await mkdtemp(join(tmpdir(), 'meunier-backup-'));
    const admin = new pg.Client({ connectionString: process.env.DATABASE_ADMIN_URL });
    await admin.connect();
    await admin.query('DROP DATABASE IF EXISTS meunier_restauracao WITH (FORCE)');
    await admin.query('CREATE DATABASE meunier_restauracao');
    await admin.end();
  });

  afterAll(async () => {
    const admin = new pg.Client({ connectionString: process.env.DATABASE_ADMIN_URL });
    await admin.connect();
    await admin.query('DROP DATABASE IF EXISTS meunier_restauracao WITH (FORCE)');
    await admin.end();
    await fecharBancos();
  });

  it('gera backup, restaura em outra base e preserva as contagens', async () => {
    const origem = await contagens(process.env.DATABASE_OWNER_URL!);
    const { stdout } = await exec('bash', [join(RAIZ, 'scripts/backup.sh'), process.env.DATABASE_OWNER_URL!, dir]);
    const arquivo = stdout.trim();
    expect(arquivo.endsWith('.dump.enc')).toBe(true);

    await exec('bash', [join(RAIZ, 'scripts/restaurar.sh'), arquivo, URL_RESTAURACAO]);
    const restaurado = await contagens(URL_RESTAURACAO);

    expect(restaurado).toEqual(origem);
    expect(origem.auditoria).toBeGreaterThan(0);
  });

  it('recusa gerar backup sem chave de cifra', async () => {
    const env = { ...process.env, MEUNIER_CHAVE_BACKUP: '' };
    await expect(exec('bash', [join(RAIZ, 'scripts/backup.sh'), process.env.DATABASE_OWNER_URL!, dir], { env })).rejects.toThrow();
  });

  it('a rotina remove backups além da retenção e mantém os recentes', async () => {
    const velho = join(dir, 'meunier-19990101T000000Z.dump.enc');
    await writeFile(velho, 'antigo');
    await exec('touch', ['-d', '60 days ago', velho]);
    const { stdout } = await exec('bash', [join(RAIZ, 'scripts/backup_rotina.sh'), process.env.DATABASE_OWNER_URL!, dir, '14']);
    expect(stdout).toContain('ok:');
    await expect(stat(velho)).rejects.toThrow();
    const recentes = (await readdir(dir)).filter((f) => f.endsWith('.dump.enc'));
    expect(recentes.length).toBeGreaterThan(0);
  });

  it('o papel dedicado copia tudo; sem BYPASSRLS o backup falha em vez de sair parcial', async () => {
    const admin = new pg.Client({ connectionString: process.env.DATABASE_OWNER_URL!.replace(/\/\/[^@]+@/, `//${new URL(process.env.DATABASE_ADMIN_URL!).username}:${new URL(process.env.DATABASE_ADMIN_URL!).password}@`) });
    await admin.connect();
    const url = new URL(process.env.DATABASE_OWNER_URL!);
    url.username = 'meunier_backup';
    url.password = 'senha-sintetica-do-teste';
    const limpar = () => admin.query(`DO $$ BEGIN IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname='meunier_backup') THEN
      DROP OWNED BY meunier_backup; DROP ROLE meunier_backup; END IF; END $$`);
    const adm = new URL(process.env.DATABASE_ADMIN_URL!);
    const URL_COMPLETA = URL_RESTAURACAO.replace('meunier_restauracao', 'meunier_completa');
    await admin.query('DROP DATABASE IF EXISTS meunier_completa WITH (FORCE)');
    await admin.query('CREATE DATABASE meunier_completa');
    try {
      await limpar();
      const sql = await readFile(join(RAIZ, 'scripts/criar_papel_backup.sql'), 'utf8');
      await admin.query(sql.replace("'<SENHA>'", `'${url.password}'`));
      const { stdout } = await exec('bash', [join(RAIZ, 'scripts/backup.sh'), url.href, dir]);
      // Leitura completa: cada tabela restaurada tem a mesma contagem da origem.
      await exec('bash', [join(RAIZ, 'scripts/restaurar.sh'), stdout.trim(), URL_COMPLETA]);
      const linhas = async (alvo: string) => {
        const c = new pg.Client({ connectionString: alvo });
        await c.connect();
        const t = await c.query("SELECT format('%I.%I', schemaname, tablename) AS t FROM pg_tables WHERE schemaname NOT IN ('pg_catalog','information_schema') ORDER BY 1");
        const r: Record<string, number> = {};
        for (const { t: nome } of t.rows) r[nome] = (await c.query(`SELECT count(*)::int AS n FROM ${nome}`)).rows[0].n;
        await c.end();
        return r;
      };
      const origem = await linhas(url.href);
      expect(Object.keys(origem).length).toBeGreaterThan(80);
      expect(await linhas(URL_COMPLETA.replace(/\/\/[^@]+@/, `//${adm.username}:${adm.password}@`))).toEqual(origem);

      // Sem escrita, mesmo desligando o somente leitura da sessão.
      const escrita = await admin.query(`SELECT
        (SELECT count(*)::int FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname NOT LIKE 'pg\\_%' AND n.nspname<>'information_schema' AND c.relkind IN ('r','p','v','m') AND has_table_privilege('meunier_backup', c.oid, 'INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')) AS tabelas,
        (SELECT count(*)::int FROM pg_class c WHERE CASE WHEN c.relkind='S' THEN has_sequence_privilege('meunier_backup', c.oid, 'USAGE,UPDATE') ELSE false END) AS sequencias,
        (SELECT count(*)::int FROM pg_namespace WHERE nspname NOT LIKE 'pg\\_%' AND has_schema_privilege('meunier_backup', oid, 'CREATE')) AS esquemas,
        (SELECT count(*)::int FROM pg_proc WHERE prosecdef AND pronamespace::regnamespace::text NOT IN ('pg_catalog','information_schema') AND has_function_privilege('meunier_backup', oid, 'EXECUTE')) AS funcoes_privilegiadas,
        has_database_privilege('meunier_backup', current_database(), 'CREATE') AS cria_no_banco`);
      expect(escrita.rows[0]).toEqual({ tabelas: 0, sequencias: 0, esquemas: 0, funcoes_privilegiadas: 0, cria_no_banco: false });
      const papel = new pg.Client({ connectionString: url.href });
      await papel.connect();
      await papel.query('SET default_transaction_read_only = off');
      for (const sql of ['DELETE FROM auditoria.eventos', 'UPDATE identidade.usuarios SET email = email', 'CREATE TABLE public.x (a int)']) {
        await expect(papel.query(sql)).rejects.toThrow(/permission denied/);
      }
      await papel.end();
      await admin.query('ALTER ROLE meunier_backup NOBYPASSRLS');
      await expect(exec('bash', [join(RAIZ, 'scripts/backup.sh'), url.href, dir])).rejects.toThrow(/row-level security/);
    } finally {
      await limpar();
      await admin.query('DROP DATABASE IF EXISTS meunier_completa WITH (FORCE)');
      await admin.end();
    }
  });

  it('recusa restaurar backup com soma de integridade adulterada', async () => {
    const { stdout } = await exec('bash', [join(RAIZ, 'scripts/backup.sh'), process.env.DATABASE_OWNER_URL!, dir]);
    const arquivo = stdout.trim();
    const { appendFile } = await import('node:fs/promises');
    await appendFile(arquivo, 'adulterado');
    await expect(exec('bash', [join(RAIZ, 'scripts/restaurar.sh'), arquivo, URL_RESTAURACAO])).rejects.toThrow();
  });
});
