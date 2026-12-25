import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { bancos, fecharBancos, novaOrganizacao, novoUsuario } from './apoio.js';
import { adicionarParticipante } from '../src/identidade/participacoes.js';
import { criarLicenca, definirModulo } from '../src/plataforma/servico.js';
import { ErroAutorizacao } from '../src/nucleo/erros.js';
import { salvarFicha } from '../src/servicos/food_truck_ficha.js';
import { agendarFoodTruck } from '../src/servicos/food_truck.js';
import {
  avaliarVisita, comentariosDoFornecedor, ErroAvaliacao, estrelas, mediaDaCategoria, notaEscrita,
  ocultarComentario, resumoDoFornecedor, visitasAvaliaveis,
} from '../src/servicos/food_truck_avaliacoes.js';

const app = bancos.app;

describe('estrelas e nota (sem banco)', () => {
  it('4,5 desenha quatro cheias e uma meia, que é o pedido do Golden Park', () => {
    expect(estrelas(4.5)).toEqual(['cheia', 'cheia', 'cheia', 'cheia', 'meia']);
  });

  it('arredonda para a meia estrela mais próxima, para o desenho bater com a nota escrita', () => {
    expect(estrelas(4.2)).toEqual(['cheia', 'cheia', 'cheia', 'cheia', 'vazia']);
    expect(estrelas(4.3)).toEqual(['cheia', 'cheia', 'cheia', 'cheia', 'meia']);
    expect(estrelas(3.7)).toEqual(['cheia', 'cheia', 'cheia', 'meia', 'vazia']);
    expect(estrelas(3.75)).toEqual(['cheia', 'cheia', 'cheia', 'cheia', 'vazia']);
  });

  it('cobre os extremos sem estourar as cinco estrelas', () => {
    expect(estrelas(0)).toEqual(['vazia', 'vazia', 'vazia', 'vazia', 'vazia']);
    expect(estrelas(5)).toEqual(['cheia', 'cheia', 'cheia', 'cheia', 'cheia']);
    expect(estrelas(9)).toEqual(['cheia', 'cheia', 'cheia', 'cheia', 'cheia']);
    expect(estrelas(-2)).toEqual(['vazia', 'vazia', 'vazia', 'vazia', 'vazia']);
  });

  it('escreve a nota com vírgula e uma casa, e traço quando não há nota', () => {
    expect(notaEscrita(4.5)).toBe('4,5');
    expect(notaEscrita(4)).toBe('4,0');
    expect(notaEscrita(null)).toBe('—');
  });
});

describe('a tela do Food Truck não promete o que não existe', () => {
  const pagina = readFileSync('app/portal/food-truck/avaliacoes/page.tsx', 'utf8');

  it('o título da tela é igual ao nome do botão do menu (regra 20)', () => {
    const menu = readFileSync('src/site/layout-portal.tsx', 'utf8');
    expect(menu).toContain("rotulo: 'Minhas avaliações'");
    expect(pagina).toContain('<h1>Minhas avaliações</h1>');
    expect(pagina).toContain("title: 'Minhas avaliações");
  });

  it('mostra a média dos Food Trucks da mesma categoria, para servir de régua', () => {
    expect(pagina).toContain('mediaDaCategoria');
    expect(pagina).toContain('Média dos Food Trucks de');
  });

  it('saiu o aviso de funcionalidade indisponível', () => {
    expect(pagina).not.toContain('ainda não está disponível');
  });

  it('mostra a nota, as estrelas e os comentários', () => {
    expect(pagina).toContain('<Estrelas');
    expect(pagina).toContain('notaEscrita');
    expect(pagina).toContain('comentariosDoFornecedor');
  });
});

describe('avaliação da visita do Food Truck', () => {
  let org: Awaited<ReturnType<typeof novaOrganizacao>>;
  let gestor: { organizacaoId: string; usuarioId: string };
  let ft: { id: string; email: string };
  let morador: { id: string; email: string };
  let outro: { id: string; email: string };
  let visita: string;
  const ctxMorador = () => ({ organizacaoId: org.id, usuarioId: morador.id });
  const ctxOutro = () => ({ organizacaoId: org.id, usuarioId: outro.id });

  beforeAll(async () => {
    org = await novaOrganizacao();
    await criarLicenca(bancos.plataforma, { organizacaoId: org.id, tipo: 'especial', modulos: ['portal_morador'], validaDe: '2020-01-01' });
    await definirModulo(bancos.plataforma, org.id, 'portal_morador', true);
    gestor = { organizacaoId: org.id, usuarioId: org.admin.id };
    ft = await novoUsuario('ft_avaliado');
    morador = await novoUsuario('morador_avalia');
    outro = await novoUsuario('morador_avalia2');
    await adicionarParticipante(app, gestor, { email: ft.email, papeis: ['food_truck'] });
    await adicionarParticipante(app, gestor, { email: morador.email, papeis: ['morador'] });
    await adicionarParticipante(app, gestor, { email: outro.email, papeis: ['morador'] });
    await salvarFicha(app, org.id, ft.id, {
      nome: 'Truck Avaliado', tipoComida: 'doce', descricao: 'Bolo', whatsapp: '19999990000', responsavelNome: 'Ana Souza',
      cpf: '52998224725', endereco: 'Rua A, 1', placa: 'ABC1D23', tipoVeiculo: 'van', marcaVeiculo: 'Fiat',
      modeloVeiculo: 'Ducato', corVeiculo: 'Branca',
    });
    await bancos.dono.query("UPDATE servicos.fichas_food_truck SET situacao_cadastro = 'aprovado' WHERE usuario_id = $1", [ft.id]);
    await agendarFoodTruck(app, org.id, { data: '2030-03-10', categoria: 'doce', nome: 'Truck Avaliado', agendadoPor: ft.id });
    // A visita precisa ter acontecido: confirmada e com data no passado em relação ao "hoje" dos testes.
    const r = await bancos.dono.query(
      "UPDATE servicos.agendamentos_food_truck SET estado = 'confirmada' WHERE organizacao_id = $1 AND agendado_por = $2 RETURNING id",
      [org.id, ft.id]);
    visita = r.rows[0].id;
  });
  afterAll(fecharBancos);

  const HOJE = '2030-03-11';

  it('lista a visita realizada como avaliável, ainda sem nota', async () => {
    const lista = await visitasAvaliaveis(app, ctxMorador(), HOJE);
    expect(lista.map((v) => v.id)).toContain(visita);
    expect(lista.find((v) => v.id === visita)!.minhaNota).toBeNull();
  });

  it('não deixa avaliar visita que ainda não aconteceu', async () => {
    await expect(avaliarVisita(app, ctxMorador(), { visitaId: visita, nota: 5, hoje: '2030-03-09' }))
      .rejects.toThrow(ErroAvaliacao);
  });

  it('recusa nota fora de 1 a 5', async () => {
    await expect(avaliarVisita(app, ctxMorador(), { visitaId: visita, nota: 0, hoje: HOJE })).rejects.toThrow('1 a 5');
    await expect(avaliarVisita(app, ctxMorador(), { visitaId: visita, nota: 6, hoje: HOJE })).rejects.toThrow('1 a 5');
  });

  it('registra a nota e o comentário, e eles aparecem para o fornecedor', async () => {
    await avaliarVisita(app, ctxMorador(), { visitaId: visita, nota: 4, comentario: 'Bolo muito bom.', hoje: HOJE });
    const resumo = await resumoDoFornecedor(app, ctxMorador(), ft.id);
    expect(resumo.total).toBe(1);
    expect(resumo.media).toBe(4);
    const coment = await comentariosDoFornecedor(app, ctxMorador(), ft.id);
    expect(coment).toHaveLength(1);
    expect(coment[0].comentario).toBe('Bolo muito bom.');
  });

  it('mostra só o primeiro nome do morador, para não expor o nome completo', async () => {
    const coment = await comentariosDoFornecedor(app, ctxMorador(), ft.id);
    expect(coment[0].autor).not.toContain(' ');
  });

  it('a mesma pessoa avaliando de novo corrige a nota, não cria uma segunda', async () => {
    await avaliarVisita(app, ctxMorador(), { visitaId: visita, nota: 5, comentario: 'Melhor ainda.', hoje: HOJE });
    const resumo = await resumoDoFornecedor(app, ctxMorador(), ft.id);
    expect(resumo.total).toBe(1);
    expect(resumo.media).toBe(5);
  });

  it('duas pessoas diferentes fazem a média: 5 e 4 dão 4,5', async () => {
    await avaliarVisita(app, ctxOutro(), { visitaId: visita, nota: 4, hoje: HOJE });
    const resumo = await resumoDoFornecedor(app, ctxMorador(), ft.id);
    expect(resumo.total).toBe(2);
    expect(resumo.media).toBe(4.5);
    expect(estrelas(resumo.media!)).toEqual(['cheia', 'cheia', 'cheia', 'cheia', 'meia']);
    expect(notaEscrita(resumo.media)).toBe('4,5');
  });

  it('avaliação sem comentário não vira comentário vazio na tela', async () => {
    const coment = await comentariosDoFornecedor(app, ctxMorador(), ft.id);
    expect(coment.every((c) => (c.comentario ?? '').length > 0)).toBe(true);
  });

  it('a Administração esconde o texto ofensivo, e a nota continua valendo na média', async () => {
    await ocultarComentario(app, gestor, { visitaId: visita, autorId: morador.id });
    const coment = await comentariosDoFornecedor(app, ctxMorador(), ft.id);
    expect(coment.some((c) => c.comentario === 'Melhor ainda.')).toBe(false);
    const resumo = await resumoDoFornecedor(app, ctxMorador(), ft.id);
    expect(resumo.total).toBe(2);
    expect(resumo.media).toBe(4.5);
  });

  it('o fornecedor não pode esconder um comentário que recebeu', async () => {
    await expect(ocultarComentario(app, { organizacaoId: org.id, usuarioId: ft.id }, { visitaId: visita, autorId: outro.id }))
      .rejects.toThrow(ErroAutorizacao);
  });

  it('quem não tem a permissão não lista visitas para avaliar', async () => {
    await expect(visitasAvaliaveis(app, { organizacaoId: org.id, usuarioId: ft.id }, HOJE))
      .rejects.toThrow(ErroAutorizacao);
  });

  it('a avaliação de uma organização não aparece em outra', async () => {
    const outraOrg = await novaOrganizacao();
    const resumo = await resumoDoFornecedor(app, { organizacaoId: outraOrg.id, usuarioId: outraOrg.admin.id }, ft.id);
    expect(resumo.total).toBe(0);
    expect(resumo.media).toBeNull();
  });

  it('a média da categoria junta os Food Trucks do mesmo tipo de comida', async () => {
    // Um segundo fornecedor de doce, com nota 3, ao lado do primeiro (5 e 4).
    const ft2 = await novoUsuario('ft_avaliado2');
    await adicionarParticipante(app, gestor, { email: ft2.email, papeis: ['food_truck'] });
    await salvarFicha(app, org.id, ft2.id, {
      nome: 'Truck Doce 2', tipoComida: 'doce', descricao: 'Churros', whatsapp: '19999990002', responsavelNome: 'Rui Alves',
      cpf: '52998224725', endereco: 'Rua C, 3', placa: 'QRS7H89', tipoVeiculo: 'van', marcaVeiculo: 'Fiat',
      modeloVeiculo: 'Ducato', corVeiculo: 'Verde',
    });
    await bancos.dono.query("UPDATE servicos.fichas_food_truck SET situacao_cadastro = 'aprovado' WHERE usuario_id = $1", [ft2.id]);
    await agendarFoodTruck(app, org.id, { data: '2030-03-17', categoria: 'doce', nome: 'Truck Doce 2', agendadoPor: ft2.id });
    const v2 = (await bancos.dono.query(
      "UPDATE servicos.agendamentos_food_truck SET estado = 'confirmada' WHERE organizacao_id = $1 AND agendado_por = $2 RETURNING id",
      [org.id, ft2.id])).rows[0].id;
    await avaliarVisita(app, ctxMorador(), { visitaId: v2, nota: 3, hoje: '2030-03-18' });

    const cat = await mediaDaCategoria(app, ctxMorador(), 'doce');
    expect(cat.fornecedores).toBe(2);
    expect(cat.total).toBe(3);
    expect(cat.media).toBeCloseTo((5 + 4 + 3) / 3, 5);

    // A categoria de outro tipo de comida não é misturada.
    const salgado = await mediaDaCategoria(app, ctxMorador(), 'salgado');
    expect(salgado.media).toBeNull();
    expect(salgado.fornecedores).toBe(0);
  });
});
