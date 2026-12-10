import { describe, expect, it } from 'vitest';
import { camposDoBloco, dadosDoFormulario, itensParaTexto, lerItens, mesclar, type Blocos } from '../src/conteudo/modelo.js';

const PADRAO: Blocos = {
  apresentacao: { texto: 'padrão' },
  contato: { telefone: '[a confirmar]', email: '[a confirmar]', horario: '[a confirmar]' },
  endereco: { texto: '[endereço a confirmar]' },
  estrutura: { itens: [{ titulo: 'Lazer', texto: 'x' }] },
  servicos: { itens: [] },
  galeria: { itens: [] },
};

describe('itens de texto (Título | Texto)', () => {
  it('lê uma linha por item e ignora linhas vazias ou sem título', () => {
    const itens = lerItens('Piscina | Aquecida\n\n | sem título\nQuadra | Poliesportiva | coberta\n');
    expect(itens).toEqual([
      { titulo: 'Piscina', texto: 'Aquecida' },
      { titulo: 'Quadra', texto: 'Poliesportiva | coberta' },
    ]);
  });

  it('ida e volta preserva os itens', () => {
    const itens = [{ titulo: 'A', texto: 'um' }, { titulo: 'B', texto: 'dois' }];
    expect(lerItens(itensParaTexto(itens))).toEqual(itens);
  });
});

describe('formulário por bloco', () => {
  it('monta os dados de contato a partir dos campos', () => {
    expect(dadosDoFormulario('contato', { telefone: ' (00) 0000 ', email: 'a@b.invalid', horario: '8h' })).toEqual({
      telefone: '(00) 0000', email: 'a@b.invalid', horario: '8h',
    });
  });

  it('campos de contato são preenchidos a partir dos dados salvos', () => {
    expect(camposDoBloco('contato', { telefone: '1', email: '2', horario: '3' })).toEqual({ telefone: '1', email: '2', horario: '3' });
    expect(camposDoBloco('servicos', { itens: [{ titulo: 'T', texto: 'D' }] })).toEqual({ itens: 'T | D' });
    expect(camposDoBloco('endereco', null)).toEqual({ texto: '' });
  });
});

describe('mesclar conteúdo publicado com o padrão', () => {
  it('usa o padrão quando nada foi publicado', () => {
    expect(mesclar(PADRAO, {})).toEqual(PADRAO);
  });

  it('substitui só os blocos publicados', () => {
    const r = mesclar(PADRAO, { contato: { telefone: '(19) 3333-4444', email: 'x@y.invalid', horario: '9h às 18h' } });
    expect(r.contato.telefone).toBe('(19) 3333-4444');
    expect(r.apresentacao.texto).toBe('padrão');
  });
});

describe('galeria', () => {
  it('lê "ID | legenda" e ignora IDs inválidos', () => {
    const id = '11111111-2222-3333-4444-555555555555';
    expect(dadosDoFormulario('galeria', { itens: `${id} | Piscina\nnao-é-id | x` })).toEqual({
      itens: [{ imagemId: id, legenda: 'Piscina' }],
    });
  });
});
