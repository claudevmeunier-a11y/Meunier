import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bancos, fecharBancos, novaOrganizacao, novoUsuario } from './apoio.js';
import { lerFicha, salvarFicha, dadosPublicacaoDaFicha } from '../src/servicos/food_truck_ficha.js';
import { cardapioPdf, gerarTokenCardapio, lerTokenCardapio } from '../src/servicos/food_truck_cardapio.js';

const app = bancos.app;
const PDF = Buffer.from('%PDF-1.4\n%cardápio sintético\n');

describe('cardápio em PDF do Food Truck', () => {
  let org: Awaited<ReturnType<typeof novaOrganizacao>>;
  let p: { id: string };
  const base = { nome: 'Truck Cardápio', tipoComida: 'doce', descricao: 'Bolo', whatsapp: '19999990000', responsavelNome: 'Maria Silva', cpf: '52998224725', endereco: 'Rua das Flores, 10', placa: 'ABC1D23', tipoVeiculo: 'van', marcaVeiculo: 'Mercedes-Benz', modeloVeiculo: 'Sprinter 415', corVeiculo: 'Branco', cardapioUrl: 'https://exemplo.invalid/cardapio' };

  beforeAll(async () => { org = await novaOrganizacao(); p = await novoUsuario('ft_cardapio'); });
  afterAll(fecharBancos);

  it('anexa o PDF, gera link público assinado e a Agenda usa o PDF no lugar do link', async () => {
    await salvarFicha(app, org.id, p.id, { ...base, aceiteRegulamento: true, cardapioPdf: { nome: 'cardapio.pdf', dados: PDF } });
    const f = (await lerFicha(app, org.id, p.id))!;
    expect(f.cardapioPdfNome).toBe('cardapio.pdf');
    expect(f.cardapioPdfUrl).toMatch(/\/cardapio\/[\w-]+\.[\w-]+$/);
    expect(dadosPublicacaoDaFicha(f, '2030-01-01').cardapioUrl).toBe(f.cardapioPdfUrl);
    const token = f.cardapioPdfUrl!.split('/cardapio/')[1]!;
    expect(lerTokenCardapio(token)).toEqual({ organizacaoId: org.id, usuarioId: p.id });
    expect(lerTokenCardapio(`${token.split('.')[0]}.x${token.split('.')[1]}`)).toBeNull();
    expect((await cardapioPdf(app, org.id, p.id))?.dados.equals(PDF)).toBe(true);
  });

  it('recusa arquivo que não é PDF e permite excluir o PDF (volta a valer o link)', async () => {
    await expect(salvarFicha(app, org.id, p.id, { ...base, cardapioPdf: { nome: 'x.pdf', dados: Buffer.from('não é pdf') } })).rejects.toThrow('PDF');
    await salvarFicha(app, org.id, p.id, { ...base, removerCardapioPdf: true });
    const f = (await lerFicha(app, org.id, p.id))!;
    expect(f.cardapioPdfNome).toBeNull();
    expect(dadosPublicacaoDaFicha(f, '2030-01-01').cardapioUrl).toBe('https://exemplo.invalid/cardapio');
    expect(await cardapioPdf(app, org.id, p.id)).toBeNull();
    expect(lerTokenCardapio(gerarTokenCardapio(org.id, p.id))).toEqual({ organizacaoId: org.id, usuarioId: p.id });
  });
});
