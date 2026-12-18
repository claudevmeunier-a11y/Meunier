import { describe, expect, it } from 'vitest';
import { validarItemFicha } from '../src/cadastro/ficha.js';
import { TIPOS_ADMIN, TIPOS_PORTAL, lerPessoaFicha, tituloItemFicha } from '../src/site/tipos-pessoa.js';

const form = (extra: Record<string, string>) => {
  const fd = new FormData();
  for (const [k, v] of Object.entries({ nome: 'Pessoa Teste', cpf: '529.982.247-25', cpfConfirmacao: '52998224725', nascimento: '1980-01-01', sexo: 'feminino', telefone: '17999990000', ...extra })) fd.set(k, v);
  return fd;
};
const validar = (fd: FormData) => { const r = lerPessoaFicha(fd, [...TIPOS_ADMIN, 'inquilino']); return { categoria: r.categoria, dados: validarItemFicha(r.categoria, r.dados) }; };

describe('tipos de pessoa na ficha', () => {
  it('proprietário que mora é o responsável; que não mora fica fora da moradia', () => {
    expect(validar(form({ tipoPessoa: 'proprietario', moraNaUnidade: 'sim' }))).toMatchObject({ categoria: 'morador', dados: { papel: 'responsavel', proprietario: 'sim' } });
    expect(validar(form({ tipoPessoa: 'proprietario', moraNaUnidade: 'nao' }))).toMatchObject({ dados: { papel: 'nao_mora', proprietario: 'sim' } });
  });
  it('a lista mostra o tipo por extenso', () => {
    expect(tituloItemFicha('morador', { proprietario: 'sim', papel: 'nao_mora' }, 'Morador')).toBe('Proprietário (não mora na unidade)');
    expect(tituloItemFicha('morador', { papel: 'inquilino' }, 'Morador')).toBe('Inquilino');
    expect(tituloItemFicha('pet', {}, 'Pet')).toBe('Pet');
  });
  it('morador responsável e inquilino não são proprietários', () => {
    expect(validar(form({ tipoPessoa: 'morador_responsavel' })).dados).toMatchObject({ papel: 'responsavel', proprietario: 'nao' });
    expect(validar(form({ tipoPessoa: 'inquilino' })).dados).toMatchObject({ papel: 'inquilino', proprietario: 'nao' });
  });
  it('veículo e pet não são aceitos por enquanto; o portal não cadastra proprietário nem inquilino', () => {
    for (const t of ['veiculo', 'pet', '']) expect(() => lerPessoaFicha(form({ tipoPessoa: t }), TIPOS_ADMIN)).toThrow('tipo da lista');
    for (const t of ['proprietario', 'inquilino', 'morador_responsavel']) expect(() => lerPessoaFicha(form({ tipoPessoa: t }), TIPOS_PORTAL)).toThrow('tipo da lista');
  });
});
