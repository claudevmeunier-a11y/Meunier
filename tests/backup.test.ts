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
    try {
      await limpar();
      const sql = await readFile(join(RAIZ, 'scripts/criar_papel_backup.sql'), 'utf8');
      await admin.query(sql.replace("'<SENHA>'", `'${url.password}'`));
      const { stdout } = await exec('bash', [join(RAIZ, 'scripts/backup.sh'), url.href, dir]);
      expect((await stat(stdout.trim())).size).toBeGreaterThan(1000);
      await admin.query('ALTER ROLE meunier_backup NOBYPASSRLS');
      await expect(exec('bash', [join(RAIZ, 'scripts/backup.sh'), url.href, dir])).rejects.toThrow(/row-level security/);
    } finally {
      await limpar();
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
