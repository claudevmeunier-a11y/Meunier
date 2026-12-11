import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bancos, fecharBancos, novaOrganizacao, novoUsuario } from './apoio.js';
import { adicionarParticipante } from '../src/identidade/participacoes.js';
import { criarLicenca, definirModulo } from '../src/plataforma/servico.js';
import { criarUnidade, vincularPessoa, encerrarVinculo } from '../src/cadastro/servico.js';
import { atualizarUnidade, historicoDaUnidade, obterUnidade } from '../src/cadastro/historico_unidade.js';
import { ErroAutorizacao, ErroValidacao } from '../src/nucleo/erros.js';

const app = bancos.app;

describe('ficha da unidade: dados e histórico', () => {
  let org: Awaited<ReturnType<typeof novaOrganizacao>>;
  let outra: Awaited<ReturnType<typeof novaOrganizacao>>;
  let admin: { organizacaoId: string; usuarioId: string };
  let morador: { organizacaoId: string; usuarioId: string };
  let outraAdmin: { organizacaoId: string; usuarioId: string };
  let unidadeId: string;

  beforeAll(async () => {
    org = await novaOrganizacao();
    outra = await novaOrganizacao();
    for (const o of [org, outra]) {
      await criarLicenca(bancos.plataforma, { organizacaoId: o.id, tipo: 'especial', modulos: ['cadastro_basico'], validaDe: '2020-01-01' });
      await definirModulo(bancos.plataforma, o.id, 'cadastro_basico', true);
    }
    admin = { organizacaoId: org.id, usuarioId: org.admin.id };
    outraAdmin = { organizacaoId: outra.id, usuarioId: outra.admin.id };
    const m = await novoUsuario('historico-morador');
    await adicionarParticipante(app, admin, { email: m.email, papeis: ['morador'] });
    morador = { organizacaoId: org.id, usuarioId: m.id };
    unidadeId = await criarUnidade(app, admin, { identificador: 'C-1', tipo: 'lote', logradouro: 'Rua Teste' });
  });

  afterAll(async () => {
    await fecharBancos();
  });

  it('registra no histórico somente os campos alterados, com valor anterior e novo', async () => {
    const mudancas = await atualizarUnidade(app, admin, unidadeId, {
      numero: '42', logradouro: 'Rua Teste', cep: '',
      empreendimento: 'Golden Park', situacao: 'Unidade habitada',
    });
    expect(mudancas.sort()).toEqual(['empreendimento', 'numero', 'situacao'].sort());

    const h = await historicoDaUnidade(app, admin, unidadeId);
    const campos = h.alteracoes.map((a) => a.campo).sort();
    expect(campos).toEqual(['empreendimento', 'numero', 'situacao']);
    const numero = h.alteracoes.find((a) => a.campo === 'numero');
    expect(numero?.valor_anterior).toBeNull();
    expect(numero?.valor_novo).toBe('42');
  });

  it('não registra nada quando nenhum campo mudou', async () => {
    const mudancas = await atualizarUnidade(app, admin, unidadeId, {
      numero: '42', logradouro: 'Rua Teste', cep: null,
      empreendimento: 'Golden Park', situacao: 'Unidade habitada',
    });
    expect(mudancas).toEqual([]);
    const h = await historicoDaUnidade(app, admin, unidadeId);
    expect(h.alteracoes).toHaveLength(3);
  });

  it('o identificador é permanente e não muda pela edição', async () => {
    await atualizarUnidade(app, admin, unidadeId, { numero: '43', identificador: 'OUTRO' } as never);
    const u = await obterUnidade(app, admin, unidadeId);
    expect(u?.identificador).toBe('C-1');
  });

  it('aceita CEP válido e rejeita CEP inválido', async () => {
    await atualizarUnidade(app, admin, unidadeId, { numero: '42', logradouro: 'Rua Teste', cep: '15600-000' });
    expect((await obterUnidade(app, admin, unidadeId))?.cep).toBe('15600-000');
    await expect(atualizarUnidade(app, admin, unidadeId, { cep: '1560' })).rejects.toBeInstanceOf(ErroValidacao);
  });

  it('rejeita campo longo demais e não altera tipo nem quadra pela edição', async () => {
    await expect(atualizarUnidade(app, admin, unidadeId, { numero: 'x'.repeat(21) })).rejects.toBeInstanceOf(ErroValidacao);
    const u = await obterUnidade(app, admin, unidadeId);
    expect(u?.logradouro).toBe('Rua Teste');
    expect(u?.tipo).toBe('lote');
  });

  it('morador sem permissão não edita nem vê o histórico', async () => {
    await expect(atualizarUnidade(app, morador, unidadeId, { numero: '1' })).rejects.toBeInstanceOf(ErroAutorizacao);
    await expect(historicoDaUnidade(app, morador, unidadeId)).rejects.toBeInstanceOf(ErroAutorizacao);
  });

  it('outra organização não enxerga a unidade nem o histórico', async () => {
    expect(await obterUnidade(app, outraAdmin, unidadeId)).toBeNull();
    const h = await historicoDaUnidade(app, outraAdmin, unidadeId);
    expect(h.alteracoes).toHaveLength(0);
    await expect(atualizarUnidade(app, outraAdmin, unidadeId, { numero: '1' })).rejects.toThrow();
  });

  it('o histórico inclui vínculos atuais e encerrados', async () => {
    const p = await novoUsuario('historico-pessoa');
    await adicionarParticipante(app, admin, { email: p.email, papeis: ['morador'] });
    const vinculoId = await vincularPessoa(app, admin, { unidadeId, email: p.email, tipo: 'morador' });
    await encerrarVinculo(app, admin, vinculoId);
    await vincularPessoa(app, admin, { unidadeId, email: p.email, tipo: 'proprietario' });

    const h = await historicoDaUnidade(app, admin, unidadeId);
    expect(h.vinculos.map((v) => v.tipo).sort()).toEqual(['morador', 'proprietario']);
    expect(h.vinculos.some((v) => v.fim !== null)).toBe(true);
  });
});
