import { afterEach, expect, it } from 'vitest';
import { URL_SITE_PADRAO, urlPublica } from '../src/site/url_publica';

const guardadas = { ...process.env };
afterEach(() => { process.env = { ...guardadas }; });

it('na produção usa MEUNIER_URL_PUBLICA', () => {
  process.env.VERCEL_ENV = 'production';
  process.env.VERCEL_URL = 'meunier-abc.vercel.app';
  process.env.MEUNIER_URL_PUBLICA = 'https://www.goldenpark.eco.br/';
  expect(urlPublica()).toBe('https://www.goldenpark.eco.br');
});

it('na pré-visualização usa o endereço da própria pré-visualização, nunca o da produção', () => {
  process.env.VERCEL_ENV = 'preview';
  process.env.VERCEL_URL = 'meunier-git-ramo-x.vercel.app';
  process.env.MEUNIER_URL_PUBLICA = 'https://www.goldenpark.eco.br';
  expect(urlPublica()).toBe('https://meunier-git-ramo-x.vercel.app');
});

it('sem variável nenhuma, cai no endereço padrão do site', () => {
  delete process.env.VERCEL_ENV;
  delete process.env.VERCEL_URL;
  delete process.env.MEUNIER_URL_PUBLICA;
  expect(urlPublica()).toBe(URL_SITE_PADRAO);
});

it('ignora valor que não seja https', () => {
  delete process.env.VERCEL_ENV;
  process.env.MEUNIER_URL_PUBLICA = 'http://exemplo.invalid';
  expect(urlPublica()).toBe(URL_SITE_PADRAO);
});
