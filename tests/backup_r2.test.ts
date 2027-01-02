// R2 falso: confere a assinatura SigV4 do curl com uma implementação independente.
import { createHash, createHmac } from 'node:crypto';
import { createServer, type Server } from 'node:http';
import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

const exec = promisify(execFile);
const RAIZ = join(import.meta.dirname, '..');
const sha = (d: Buffer | string) => createHash('sha256').update(d).digest('hex');
const hmac = (k: Buffer | string, d: string) => createHmac('sha256', k).update(d).digest();
const objetos = new Map<string, Buffer>();
let servidor: Server;
let env: NodeJS.ProcessEnv;

beforeAll(async () => {
  servidor = createServer((req, res) => {
    const partes: Buffer[] = [];
    req.on('data', (p) => partes.push(p));
    req.on('end', () => {
      const corpo = Buffer.concat(partes);
      const url = new URL(req.url!, 'http://x');
      const m = /Credential=([^/]+)\/(\d{8})\/auto\/s3\/aws4_request, SignedHeaders=([^,]+), Signature=(\w+)/.exec(req.headers.authorization ?? '');
      const assinados = m?.[3].split(';') ?? [];
      const consulta = url.search.slice(1).split('&').filter(Boolean).sort().join('&');
      const canonico = [req.method, url.pathname, consulta, ...assinados.map((h) => `${h}:${String(req.headers[h]).trim()}`), '', m?.[3], req.headers['x-amz-content-sha256']].join('\n');
      const chave = ['auto', 's3', 'aws4_request'].reduce((k, p) => hmac(k, p), hmac('AWS4segredo', m?.[2] ?? ''));
      const esperada = hmac(chave, ['AWS4-HMAC-SHA256', req.headers['x-amz-date'], `${m?.[2]}/auto/s3/aws4_request`, sha(canonico)].join('\n')).toString('hex');
      if (m?.[1] !== 'chave' || m[4] !== esperada || req.headers['x-amz-content-sha256'] !== sha(corpo)) return res.writeHead(403).end();
      const nome = url.pathname.split('/')[2];
      if (req.method === 'PUT') { objetos.set(nome, corpo); return res.end(); }
      if (req.method === 'DELETE') { objetos.delete(nome); return res.writeHead(204).end(); }
      if (nome) return res.end(objetos.get(nome));
      // Lista em páginas de 2 para exercitar a continuação.
      const todos = [...objetos.keys()].sort();
      const de = url.searchParams.get('continuation-token');
      const resto = todos.filter((k) => !de || k > de);
      const pagina = resto.slice(0, 2);
      res.end(`<ListBucketResult xmlns="http://s3.amazonaws.com/doc/2006-03-01/">${pagina.map((k) => `<Contents><Key>${k}</Key><Size>${objetos.get(k)!.length}</Size></Contents>`).join('')}${resto.length > 2 ? `<NextContinuationToken>${pagina[1]}</NextContinuationToken>` : ''}</ListBucketResult>`);
    });
  });
  await new Promise<void>((ok) => servidor.listen(0, '127.0.0.1', ok));
  env = { ...process.env, R2_ENDPOINT: `http://127.0.0.1:${(servidor.address() as { port: number }).port}`,
    R2_BUCKET: 'balde', R2_ACCESS_KEY_ID: 'chave', R2_SECRET_ACCESS_KEY: 'segredo', NO_PROXY: '127.0.0.1', no_proxy: '127.0.0.1' };
});
afterAll(() => { servidor.close(); });
beforeEach(() => objetos.clear());

const rodar = (script: string, args: string[] = [], extra: Record<string, string> = {}) =>
  exec('bash', [join(RAIZ, 'scripts', script), ...args], { env: { ...env, ...extra } });

describe('backup no R2 pela API S3', () => {
  it('envia, confere e baixa a cópia mais recente', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'r2-'));
    const nome = 'meunier-20300101T000000Z.dump.enc';
    await writeFile(join(dir, 'a'), 'conteudo cifrado');
    await rodar('enviar_r2.sh', [join(dir, 'a'), nome]);
    await rodar('enviar_r2.sh', [join(dir, 'a'), `${nome}.sha256`]);
    const destino = await mkdtemp(join(tmpdir(), 'r2-'));
    expect((await rodar('baixar_r2.sh', [destino])).stdout.trim()).toBe(nome);
    expect(await readFile(join(destino, nome), 'utf8')).toBe('conteudo cifrado');
  });

  it('recusa credencial errada', async () => {
    await expect(rodar('listar_r2.sh', [], { R2_SECRET_ACCESS_KEY: 'errada' })).rejects.toThrow();
    await expect(rodar('limpar_r2.sh', [], { R2_SECRET_ACCESS_KEY: 'errada' })).rejects.toThrow();
  });

  it('a retenção apaga só diárias e mensais vencidas', async () => {
    const hoje = new Date().toISOString().slice(0, 10).replaceAll('-', '');
    const manter = [`meunier-${hoje}T000000Z.dump.enc`, `mensal-meunier-${hoje}T000000Z.dump.enc`, 'outro.txt'];
    const apagar = ['meunier-19990101T000000Z.dump.enc', 'meunier-19990101T000000Z.dump.enc.sha256', 'mensal-meunier-19990101T000000Z.dump.enc'];
    for (const k of [...manter, ...apagar]) objetos.set(k, Buffer.from('x'));
    await rodar('limpar_r2.sh', ['14']);
    expect([...objetos.keys()].sort()).toEqual([...manter].sort());
  });

  it('o limite conta diárias, mensais e somas, e barra qualquer envio', async () => {
    for (const k of ['meunier-20300101T000000Z.dump.enc', 'meunier-20300101T000000Z.dump.enc.sha256', 'mensal-meunier-20300101T000000Z.dump.enc', 'mensal-meunier-20300101T000000Z.dump.enc.sha256']) objetos.set(k, Buffer.alloc(100));
    const dir = await mkdtemp(join(tmpdir(), 'r2-'));
    await writeFile(join(dir, 'a'), Buffer.alloc(50));
    await expect(rodar('enviar_r2.sh', [join(dir, 'a'), 'novo'], { R2_ALERTA_BYTES: '400', R2_MAXIMO_BYTES: '449' })).rejects.toMatchObject({ code: 3 });
    expect(objetos.has('novo')).toBe(false);
  });

  it('a retenção nunca apaga a única cópia diária, mesmo vencida', async () => {
    const chaves = ['meunier-19990101T000000Z.dump.enc', 'meunier-19990101T000000Z.dump.enc.sha256'];
    for (const k of chaves) objetos.set(k, Buffer.from('x'));
    await rodar('limpar_r2.sh', ['14']);
    expect([...objetos.keys()].sort()).toEqual(chaves);
  });

  it('alerta perto do limite e recusa acima dele', async () => {
    for (const k of ['a', 'b', 'c']) objetos.set(k, Buffer.alloc(100));
    const limites = { R2_ALERTA_BYTES: '400', R2_MAXIMO_BYTES: '500' };
    await rodar('limite_r2.sh', ['0'], limites);
    await expect(rodar('limite_r2.sh', ['150'], limites)).rejects.toMatchObject({ code: 4 });
    await expect(rodar('limite_r2.sh', ['300'], limites)).rejects.toMatchObject({ code: 3 });
  });
});
