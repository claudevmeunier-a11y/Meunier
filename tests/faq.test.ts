import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { FAQ, buscarFaq } from '../src/site/faq';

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
  it('é o último cartão do início do portal e a tela exige acesso ao portal', () => {
    const inicio = readFileSync('app/portal/page.tsx', 'utf8');
    expect(inicio.lastIndexOf('{faq.titulo}')).toBeGreaterThan(inicio.lastIndexOf("'/portal/saida'"));
    expect(readFileSync('app/portal/faq/page.tsx', 'utf8')).toContain("permissoes.has('portal.acessar')");
  });
  it.each([
    ['nao recebi o boleto', 'boleto-nao-chegou'],
    ['quero tirar a multa e os juros', 'boleto-multa'],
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
