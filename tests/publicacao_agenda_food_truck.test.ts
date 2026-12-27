import { afterAll, describe, expect, it } from 'vitest';
import { generateKeyPairSync } from 'node:crypto';
import { publicarEventoAgenda } from '../src/servicos/agenda_google.js';
import { descricaoFoodTruck, publicacaoFoodTruck, tituloFoodTruck, type DadosPublicacaoFoodTruck } from '../src/servicos/publicacao_agenda/food_truck.js';
import { contextoFoodTruck } from '../src/servicos/publicacao_agenda/contexto.js';
import { linkInstagram, linkWhatsapp, telefoneFormatado, whatsappInternacional } from '../src/servicos/publicacao_agenda/links.js';
import { validarComercial, lerFicha, salvarFicha } from '../src/servicos/food_truck_ficha.js';
import { bancos, fecharBancos, novaOrganizacao, novoUsuario } from './apoio.js';

const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const credenciais = { client_email: 'agenda@exemplo.iam.gserviceaccount.com', private_key: privateKey.export({ type: 'pkcs8', format: 'pem' }).toString(), token_uri: 'https://oauth.exemplo/token' };
function buscarFalso(respostas: Array<{ ok: boolean; status?: number; body: unknown }>) {
  const chamadas: Array<{ url: string; init?: RequestInit }> = [];
  const f = (async (url: string, init?: RequestInit) => {
    chamadas.push({ url: String(url), init });
    const r = respostas.shift()!;
    return { ok: r.ok, status: r.status ?? 200, json: async () => r.body } as Response;
  }) as typeof fetch;
  return { f, chamadas };
}

const MINIMO: DadosPublicacaoFoodTruck = {
  data: '2030-05-10', nome: 'Sabor na Rua', categoria: 'salgado', descricao: 'Lanches na chapa',
  especialidade: null, cardapioUrl: null, whatsapp: '17999990000', whatsappDivulgacao: false, instagram: null,
  formasPagamento: [], aceitaEncomendas: null, fazEntrega: null, observacaoComercial: null,
};
const COMPLETO: DadosPublicacaoFoodTruck = {
  ...MINIMO, especialidade: 'Hambúrguer artesanal', cardapioUrl: 'https://cardapio.exemplo/sabor', whatsappDivulgacao: true,
  instagram: 'sabornarua', formasPagamento: ['pix', 'credito'], aceitaEncomendas: true, fazEntrega: false, observacaoComercial: 'Encomendas até as 17h',
};
const ctx = contextoFoodTruck();
afterAll(fecharBancos);

describe('publicação do Food Truck na Agenda Oficial (modelo)', () => {
  it('título no padrão emoji + nome | especialidade, com 🚚 sem especialidade identificada e limite de tamanho', () => {
    expect(tituloFoodTruck(COMPLETO)).toBe('🍔 Sabor na Rua | Hambúrguer artesanal');
    expect(tituloFoodTruck({ ...MINIMO, descricao: 'Comidinhas variadas' })).toBe('🚚 Sabor na Rua');
    expect(tituloFoodTruck({ ...MINIMO, nome: 'José Espetinhos', especialidade: 'Churrasco' })).toBe('🍢 José Espetinhos | Churrasco');
    expect(tituloFoodTruck({ ...MINIMO, nome: 'Doce Encanto', categoria: 'doce', especialidade: 'Sobremesas' })).toBe('🍰 Doce Encanto | Sobremesas');
    expect(tituloFoodTruck({ ...MINIMO, nome: 'N'.repeat(90) }).length).toBeLessThanOrEqual(70);
  });

  it('descrição completa com todas as seções e links válidos', () => {
    const d = descricaoFoodTruck(COMPLETO, ctx);
    for (const t of ['🍴 GASTRONOMIA NO GOLDEN PARK', 'Especialidade: Hambúrguer artesanal', '📋 CARDÁPIO', 'https://cardapio.exemplo/sabor', 'WhatsApp: (17) 99999-0000',
      'https://wa.me/5517999990000?text=Ol%C3%A1!%20Vi%20sua%20programa%C3%A7%C3%A3o', 'https://www.instagram.com/sabornarua/', 'Pix · Cartão de crédito',
      'Encomendas antecipadas: Sim', '18h às 22h']) {
      expect(d).toContain(t);
    }
  });

  it('não divulga informação legada de entrega residencial, mesmo que preenchida', () => {
    expect(descricaoFoodTruck({ ...COMPLETO, fazEntrega: true }, ctx)).not.toMatch(/entrega nas residências/i);
    expect(descricaoFoodTruck(COMPLETO, ctx)).not.toMatch(/entrega nas residências/i);
  });

  it('fornecedor sem campos opcionais: seções omitidas e nenhum texto de vazio', () => {
    const d = descricaoFoodTruck(MINIMO, ctx);
    for (const t of ['CARDÁPIO', 'PEDIDOS', 'PAGAMENTO', 'FACILIDADES', 'wa.me', 'Especialidade']) expect(d).not.toContain(t);
    expect(d).not.toMatch(/não informado|null|undefined|sem cadastro|indisponível/i);
    expect(d).toContain('Nome fantasia: Sabor na Rua');
  });

  it('cor pela categoria real; local e horário dos parâmetros vigentes', () => {
    expect(publicacaoFoodTruck(MINIMO, ctx)).toMatchObject({ colorId: '6', inicio: '18:00', fim: '22:00', data: '2030-05-10' });
    expect(publicacaoFoodTruck({ ...MINIMO, categoria: 'doce' }, ctx).colorId).toBe('4');
    expect(publicacaoFoodTruck({ ...MINIMO, categoria: 'livre' }, ctx).colorId).toBe('10');
    expect(publicacaoFoodTruck(MINIMO, ctx).local).toContain('Golden Park Ecolazer Residence, Avenida Marginal Rodovia Washington Luís');
  });

  it('links: WhatsApp internacional, telefone formatado, Instagram e recusa de inválidos', () => {
    expect(whatsappInternacional('(17) 99999-0000')).toBe('5517999990000');
    expect(whatsappInternacional('5517999990000')).toBe('5517999990000');
    expect(whatsappInternacional('123')).toBeNull();
    expect(linkWhatsapp('17999990000')).toBe('https://wa.me/5517999990000');
    expect(telefoneFormatado('1735120112')).toBe('(17) 3512-0112');
    expect(linkInstagram('@meu.truck')).toBe('https://www.instagram.com/meu.truck/');
    expect(linkInstagram('perfil inválido')).toBeNull();
    expect(descricaoFoodTruck({ ...MINIMO, cardapioUrl: 'javascript:alert(1)' }, ctx)).not.toContain('CARDÁPIO');
  });
});

describe('publicação no Google Agenda (serviço central)', () => {
  it('cria com local, cor e marcação da integração; atualiza o mesmo evento sem duplicar; recria se foi apagado', async () => {
    const pub = publicacaoFoodTruck(COMPLETO, ctx);
    const marcador = { tipo: 'food_truck', referencia: 'u1:2030-05-10' };
    const a = buscarFalso([{ ok: true, body: { access_token: 't' } }, { ok: true, body: { id: 'novo1' } }]);
    expect(await publicarEventoAgenda({ calendarId: 'cal', publicacao: pub, marcador }, { credenciais, buscar: a.f })).toBe('novo1');
    const corpo = JSON.parse(String(a.chamadas[1]!.init!.body));
    expect(a.chamadas[1]!.init!.method).toBe('POST');
    expect(corpo).toMatchObject({ colorId: '6', summary: '🍔 Sabor na Rua | Hambúrguer artesanal', extendedProperties: { private: { origem: 'meunier', tipo: 'food_truck' } } });
    expect(corpo.location).toContain('Golden Park');
    expect(corpo.start).toEqual({ dateTime: '2030-05-10T18:00:00-03:00', timeZone: 'America/Sao_Paulo' });

    const b = buscarFalso([{ ok: true, body: { access_token: 't' } }, { ok: true, body: { id: 'novo1' } }]);
    expect(await publicarEventoAgenda({ calendarId: 'cal', publicacao: pub, eventoId: 'novo1', marcador }, { credenciais, buscar: b.f })).toBe('novo1');
    expect(b.chamadas).toHaveLength(2);
    expect(b.chamadas[1]!.init!.method).toBe('PATCH');

    const c = buscarFalso([{ ok: true, body: { access_token: 't' } }, { ok: false, status: 404, body: {} }, { ok: true, body: { id: 'novo2' } }]);
    expect(await publicarEventoAgenda({ calendarId: 'cal', publicacao: pub, eventoId: 'sumiu', marcador }, { credenciais, buscar: c.f })).toBe('novo2');
  });
});

describe('dados comerciais no cadastro', () => {
  it('valida, normaliza e grava os campos opcionais', async () => {
    expect(validarComercial({ instagram: 'https://www.instagram.com/meu.truck/', aceitaEncomendas: 'sim', formasPagamento: ['pix', 'pix'] }))
      .toMatchObject({ instagram: 'meu.truck', aceitaEncomendas: true, fazEntrega: null, formasPagamento: ['pix'], whatsappDivulgacao: false });
    expect(() => validarComercial({ formasPagamento: ['cheque'] })).toThrow('Forma de pagamento');
    expect(() => validarComercial({ instagram: 'nome com espaço' })).toThrow('Instagram');
    const org = await novaOrganizacao();
    const u = await novoUsuario('comercial');
    const base = { nome: 'Truck', tipoComida: 'doce', descricao: 'Doces', whatsapp: '17999990000', responsavelNome: 'Pessoa Sintética', cpf: '52998224725', endereco: 'Rua Sintética, 10', placa: 'ABC1D23', tipoVeiculo: 'van', marcaVeiculo: 'Marca', modeloVeiculo: 'Modelo', corVeiculo: 'Branco', aceiteRegulamento: true };
    await salvarFicha(bancos.app, org.id, u.id, { ...base, comercial: validarComercial({ especialidade: 'Sobremesas', formasPagamento: ['pix'], fazEntrega: 'nao', whatsappDivulgacao: true }) });
    expect((await lerFicha(bancos.app, org.id, u.id))!.comercial).toEqual({ especialidade: 'Sobremesas', instagram: null, formasPagamento: ['pix'], aceitaEncomendas: null, fazEntrega: false, observacaoComercial: null, whatsappDivulgacao: true });
  });
});
