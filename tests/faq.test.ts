import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { FAQ, buscarFaq } from '../src/site/faq';
import { atalhosDaConta } from '../src/site/atalhos_portal';
import { bancos } from './apoio';

const perguntas = FAQ.flatMap((g) => g.perguntas);

describe('FAQ do portal', () => {
  it('toda pergunta tem resposta e identificador único', () => {
    expect(new Set(perguntas.map((p) => p.id)).size).toBe(perguntas.length);
    for (const p of perguntas) expect(p.resposta.length, p.id).toBeGreaterThan(0);
  });
  it('não cita unidades nem telefones pessoais', () => {
    const texto = JSON.stringify(FAQ);
    expect(texto).not.toMatch(/\b\d{1,2}\s?[—-]\s?[A-Z]\d?\b|\b[A-Z]\d[- ]\d{1,2}\b|\(\d{2}\)\s?\d{4,5}/);
  });
  it('é o último atalho do portal e a tela exige acesso ao portal', async () => {
    const atalhos = await atalhosDaConta(bancos.app, new Set(['portal.acessar']));
    expect(atalhos.at(-1)?.href).toBe('/portal/faq');
    expect(atalhos.some((a) => a.grupo === 'Administração')).toBe(false);
    expect((await atalhosDaConta(bancos.app, new Set())).some((a) => a.href === '/portal/faq')).toBe(false);
    expect(readFileSync('app/portal/faq/page.tsx', 'utf8')).toContain("permissoes.has('portal.acessar')");
  });
  it('pergunta pendente de revisão não aparece na lista nem na busca', () => {
    expect(perguntas.some((p) => p.id === 'boleto-multa')).toBe(false);
    expect(buscarFaq('multa e juros').some((p) => p.id === 'boleto-multa')).toBe(false);
  });
  it.each([
    ['nao recebi o boleto', 'boleto-nao-chegou'],
    ['tem um cabo caido na calçada', 'fio-caido'],
    ['lâmpada do poste apagada', 'luz-queimada'],
    ['entrou um uber que eu não autorizei', 'entrada-desconhecida'],
    ['urubu em casa', 'aves'],
    ['boleto falso', 'boleto-verdadeiro'],
  ])('busca "%s" leva à resposta certa', (termo, id) => {
    expect(buscarFaq(termo)[0]?.id).toBe(id);
  });
  it('sem correspondência, não inventa resposta', () => {
    expect(buscarFaq('receita de bolo de cenoura')).toEqual([]);
    expect(buscarFaq('  ')).toEqual([]);
  });
});
