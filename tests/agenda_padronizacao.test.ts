import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { generateKeyPairSync } from 'node:crypto';
import { bancos, fecharBancos, novaOrganizacao } from './apoio.js';
import { criarLicenca, definirModulo } from '../src/plataforma/servico.js';
import { listarEventosAgenda, type EventoListado } from '../src/servicos/agenda_google.js';
import { CORES_PADRAO } from '../src/servicos/publicacao_agenda/cores.js';
import { aplicarPadronizacao, classificarEvento } from '../src/servicos/publicacao_agenda/padronizacao_cores.js';
import { reverterCorrecao } from '../src/servicos/publicacao_agenda/correcao_cores.js';

const ev = (p: Partial<EventoListado>): EventoListado => ({ id: 'x', titulo: '', descricao: '', inicio: '2026-12-20', colorId: null, origem: null, tipo: null, recorrente: false, ...p });
const fornecedores = [{ nome: 'José teste', categoria: 'salgado' as const }, { nome: 'Doce Encanto', categoria: 'doce' as const }];
const cores = { ...CORES_PADRAO };

describe('padronização das cores dos eventos existentes', () => {
  it('classifica pelo vínculo, pelo fornecedor, pelo restaurante e o restante como Associação', () => {
    expect(classificarEvento(ev({ titulo: '🍢 José Teste', origem: 'meunier', tipo: 'food_truck' }), fornecedores, cores)).toMatchObject({ tipoCor: 'food_truck_salgado', corNova: '6', mudar: true });
    expect(classificarEvento(ev({ titulo: 'Doce Encanto no Golden', colorId: '4' }), fornecedores, cores)).toMatchObject({ tipoCor: 'food_truck_doce', mudar: false });
    expect(classificarEvento(ev({ titulo: 'Noite italiana', descricao: 'No Restaurante do clube' }), fornecedores, cores)).toMatchObject({ tipoCor: 'restaurante', corNova: '5' });
    // Fornecedores não cadastrados: pelo emoji do título (como na agenda real).
    expect(classificarEvento(ev({ titulo: "🍔 Rib's Burger" }), fornecedores, cores)).toMatchObject({ tipoCor: 'food_truck_salgado', corNova: '6' });
    expect(classificarEvento(ev({ titulo: '🍧 Ítalo Sorvetes' }), fornecedores, cores)).toMatchObject({ tipoCor: 'food_truck_doce', corNova: '4' });
    expect(classificarEvento(ev({ titulo: '🚚 Batata recheada' }), fornecedores, cores)).toMatchObject({ tipoCor: 'food_truck_salgado' });
    expect(classificarEvento(ev({ titulo: '🚚 Cido verduras', colorId: '8' }), fornecedores, cores)).toMatchObject({ tipoCor: 'food_truck_livre', corNova: '10' });
    expect(classificarEvento(ev({ titulo: '🌽 Cícero pamonha' }), fornecedores, cores)).toMatchObject({ tipoCor: 'food_truck_salgado' });
    expect(classificarEvento(ev({ titulo: '🚚 Nossa Senhora', colorId: '8' }), fornecedores, cores)).toMatchObject({ mudar: false, pendente: true });
    expect(classificarEvento(ev({ titulo: 'Natal' }), fornecedores, cores)).toMatchObject({ tipoCor: 'associacao' });
    expect(classificarEvento(ev({ titulo: 'Festa Junina' }), fornecedores, cores)).toMatchObject({ tipoCor: 'associacao', corNova: '9', motivo: 'Evento da Associação' });
  });

  it('usa o telefone cadastrado como segunda opção de vínculo com o fornecedor', () => {
    const comTel = [
      { nome: 'Pastel Sintético', categoria: 'salgado' as const, telefone: '11999990001' },
      { nome: 'Gelato Fictício', categoria: 'doce' as const, telefone: '5511988880002' },
      { nome: 'Dup A', categoria: 'salgado' as const, telefone: '11977770003' },
      { nome: 'Dup B', categoria: 'doce' as const, telefone: '11977770003' },
    ];
    // Título abreviado, telefone na descrição (com +55, espaços e traço) → doce.
    expect(classificarEvento(ev({ titulo: '🚚 Gela…', descricao: 'Contato: +55 (11) 98888-0002' }), comTel, cores)).toMatchObject({ tipoCor: 'food_truck_doce', motivo: 'Fornecedor do Food Truck pelo telefone: Gelato Fictício' });
    // Sem o 9 na frente ainda vincula (mesmo DDD e 8 últimos dígitos).
    expect(classificarEvento(ev({ titulo: '🚚 Nossa', descricao: '11 9999-0001' }), comTel, cores)).toMatchObject({ tipoCor: 'food_truck_salgado' });
    // O nome tem prioridade sobre o telefone.
    expect(classificarEvento(ev({ titulo: 'Pastel Sintético', descricao: '11988880002' }), comTel, cores)).toMatchObject({ tipoCor: 'food_truck_salgado' });
    // Telefone de mais de um fornecedor ou desconhecido → não vincula (fica pendente).
    expect(classificarEvento(ev({ titulo: '🚚 X', descricao: '11977770003' }), comTel, cores)).toMatchObject({ pendente: true });
    expect(classificarEvento(ev({ titulo: '🚚 X', descricao: '11911112222' }), comTel, cores)).toMatchObject({ pendente: true });
  });

  it('lista eventos paginando e ignorando cancelados', async () => {
    const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
    const credenciais = { client_email: 'a@b.iam.gserviceaccount.com', private_key: privateKey.export({ type: 'pkcs8', format: 'pem' }).toString(), token_uri: 'https://oauth.exemplo/token' };
    const respostas = [
      { access_token: 't' },
      { nextPageToken: 'p2', items: [{ id: 'a', summary: 'Festa', start: { date: '2026-06-20' } }, { id: 'b', status: 'cancelled' }] },
      { items: [{ id: 'c', summary: 'José teste', colorId: '6', start: { dateTime: '2026-12-20T18:00:00-03:00' }, extendedProperties: { private: { origem: 'meunier', tipo: 'food_truck' } } }] },
    ];
    const buscar = (async () => ({ ok: true, status: 200, json: async () => respostas.shift() })) as unknown as typeof fetch;
    const lista = await listarEventosAgenda({ calendarId: 'cal', de: '2025-01-01', ate: '2027-01-01' }, { credenciais, buscar });
    expect(lista.map((e) => [e.id, e.inicio, e.colorId, e.origem])).toEqual([['a', '2026-06-20', null, null], ['c', '2026-12-20', '6', 'meunier']]);
  });
});

describe('aplicação e desfazer', () => {
  let org: Awaited<ReturnType<typeof novaOrganizacao>>;
  beforeAll(async () => {
    org = await novaOrganizacao();
    await criarLicenca(bancos.plataforma, { organizacaoId: org.id, tipo: 'especial', modulos: ['cadastro_basico'], validaDe: '2020-01-01' });
    await definirModulo(bancos.plataforma, org.id, 'cadastro_basico', true);
  });
  afterAll(fecharBancos);

  it('muda só a cor, registra na auditoria, não repete e desfaz', async () => {
    const ctx = { organizacaoId: org.id, usuarioId: org.admin.id };
    const agenda = new Map<string, string | null>([['e1', null], ['e2', '9'], ['e3', '11']]);
    const g = { obter: async (id: string) => (agenda.has(id) ? { colorId: agenda.get(id) ?? null } : null), alterar: async (id: string, c: string | null) => { agenda.set(id, c); } };
    const propostas = [ev({ id: 'e1', titulo: 'Festa Junina' }), ev({ id: 'e2', titulo: 'Assembleia', colorId: '9' }), ev({ id: 'e3', titulo: 'José teste', colorId: '11' })].map((e) => classificarEvento(e, fornecedores, cores));
    expect(await aplicarPadronizacao(bancos.app, ctx, 'cal', propostas, g, 'padronizacao-20261217090000')).toEqual({ alterados: 2, jaCorretos: 0, falhas: 0 });
    expect([...agenda.entries()]).toEqual([['e1', '9'], ['e2', '9'], ['e3', '6']]);
    expect(await aplicarPadronizacao(bancos.app, ctx, 'cal', propostas, g, 'padronizacao-20261217090100')).toEqual({ alterados: 0, jaCorretos: 2, falhas: 0 });
    const r = await reverterCorrecao(bancos.app, org.id, org.admin.id, 'padronizacao-20261217090000', { obter: (_c, id) => g.obter(id), alterar: (_c, id, c) => g.alterar(id, c) });
    expect(r).toEqual({ revertidos: 2, mantidos: 0, falhas: 0 });
    expect([...agenda.entries()]).toEqual([['e1', null], ['e2', '9'], ['e3', '11']]);
  });
});
