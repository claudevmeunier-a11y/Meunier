import { createCipheriv, createDecipheriv, createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';

const PARAMS = { N: 2 ** 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };

export function hashSenha(senha: string): Promise<string> {
  const sal = randomBytes(16);
  return new Promise((resolve, reject) =>
    scrypt(senha, sal, 64, PARAMS, (erro, chave) => {
      if (erro) return reject(erro);
      resolve(`scrypt$${sal.toString('base64')}$${chave.toString('base64')}`);
    }),
  );
}

export function verificarSenha(senha: string, armazenado: string): Promise<boolean> {
  const [alg, salB64, chaveB64] = armazenado.split('$');
  if (alg !== 'scrypt' || !salB64 || !chaveB64) return Promise.resolve(false);
  const esperado = Buffer.from(chaveB64, 'base64');
  return new Promise((resolve, reject) =>
    scrypt(senha, Buffer.from(salB64, 'base64'), esperado.length, PARAMS, (erro, chave) => {
      if (erro) return reject(erro);
      resolve(chave.length === esperado.length && timingSafeEqual(chave, esperado));
    }),
  );
}

export function novoToken(): string {
  return randomBytes(32).toString('base64url');
}

/** O banco guarda somente o hash do token de sessão, nunca o token. */
export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

function chaveDeCifra(): Buffer {
  const b64 = process.env.MEUNIER_CHAVE_CIFRA;
  if (!b64) throw new Error('MEUNIER_CHAVE_CIFRA ausente');
  const chave = Buffer.from(b64, 'base64');
  if (chave.length !== 32) throw new Error('MEUNIER_CHAVE_CIFRA deve conter 32 bytes em base64');
  return chave;
}

/** Cifra autenticada (AES-256-GCM) para dados sensíveis, como o segredo de MFA. */
export function cifrar(texto: string): string {
  const iv = randomBytes(12);
  const cifra = createCipheriv('aes-256-gcm', chaveDeCifra(), iv);
  const ct = Buffer.concat([cifra.update(texto, 'utf8'), cifra.final()]);
  return ['v1', iv.toString('base64'), cifra.getAuthTag().toString('base64'), ct.toString('base64')].join(':');
}

export function decifrar(valor: string): string {
  const [versao, iv, tag, ct] = valor.split(':');
  if (versao !== 'v1' || !iv || !tag || !ct) throw new Error('formato de cifra desconhecido');
  const decifra = createDecipheriv('aes-256-gcm', chaveDeCifra(), Buffer.from(iv, 'base64'));
  decifra.setAuthTag(Buffer.from(tag, 'base64'));
  return Buffer.concat([decifra.update(Buffer.from(ct, 'base64')), decifra.final()]).toString('utf8');
}

const VERSAO_BYTES = 0x01;

/** Cifra binária (AES-256-GCM) para arquivos. Formato: versão(1) | iv(12) | tag(16) | conteúdo. */
export function cifrarBytes(dados: Buffer): Buffer {
  const iv = randomBytes(12);
  const cifra = createCipheriv('aes-256-gcm', chaveDeCifra(), iv);
  const ct = Buffer.concat([cifra.update(dados), cifra.final()]);
  return Buffer.concat([Buffer.from([VERSAO_BYTES]), iv, cifra.getAuthTag(), ct]);
}

export function decifrarBytes(valor: Buffer): Buffer {
  if (valor.length < 29 || valor[0] !== VERSAO_BYTES) throw new Error('formato de cifra desconhecido');
  const iv = valor.subarray(1, 13);
  const tag = valor.subarray(13, 29);
  const decifra = createDecipheriv('aes-256-gcm', chaveDeCifra(), iv);
  decifra.setAuthTag(tag);
  return Buffer.concat([decifra.update(valor.subarray(29)), decifra.final()]);
}
