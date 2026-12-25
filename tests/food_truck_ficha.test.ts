import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bancos, fecharBancos, novaOrganizacao, novoUsuario } from './apoio.js';
import { lerFicha, salvarFicha, salvarHorarioFicha, validarFicha, validarTiposAlimento, validarHorarioFornecedor, horarioPadraoFornecedor, validarComercial, dadosPublicacaoDaFicha } from '../src/servicos/food_truck_ficha.js';
import { descricaoFoodTruck } from '../src/servicos/publicacao_agenda/food_truck.js';
import { contextoFoodTruck } from '../src/servicos/publicacao_agenda/contexto.js';
import { agendarFoodTruck, vagasDoDia, primeiroAgendamentoFornecedor } from '../src/servicos/food_truck.js';
import { registrarCienciaDoAgendamento } from '../src/servicos/regulamentos.js';
import { comOrganizacao } from '../src/nucleo/db.js';

const app = bancos.app;
const descricaoEvento = (f: Parameters<typeof dadosPublicacaoDaFicha>[0]) => descricaoFoodTruck(dadosPublicacaoDaFicha(f, '2030-01-01'), contextoFoodTruck());

describe('ficha do Food Truck', () => {
  let org: Awaited<ReturnType<typeof novaOrganizacao>>;
  let pessoa: { id: string };

  beforeAll(async () => {
    org = await novaOrganizacao();
    pessoa = await novoUsuario('ficha_ft');
  });
  afterAll(fecharBancos);

  it('valida os campos da ficha', () => {
    expect(() => validarFicha({ nome: '', tipoComida: 'doce', descricao: 'x', whatsapp: '19999999999', responsavelNome: 'Maria Silva', cpf: '52998224725', endereco: 'Rua das Flores, 10', placa: 'ABC1D23', tipoVeiculo: 'van', marcaVeiculo: 'Mercedes-Benz', modeloVeiculo: 'Sprinter 415', corVeiculo: 'Branco' })).toThrow('nome');
    expect(() => validarFicha({ nome: 'A', tipoComida: 'outra', descricao: 'x', whatsapp: '19999999999', responsavelNome: 'Maria Silva', cpf: '52998224725', endereco: 'Rua das Flores, 10', placa: 'ABC1D23', tipoVeiculo: 'van', marcaVeiculo: 'Mercedes-Benz', modeloVeiculo: 'Sprinter 415', corVeiculo: 'Branco' })).toThrow('tipo');
    expect(() => validarFicha({ nome: 'A', tipoComida: 'doce', descricao: '', whatsapp: '19999999999', responsavelNome: 'Maria Silva', cpf: '52998224725', endereco: 'Rua das Flores, 10', placa: 'ABC1D23', tipoVeiculo: 'van', marcaVeiculo: 'Mercedes-Benz', modeloVeiculo: 'Sprinter 415', corVeiculo: 'Branco' })).toThrow('vende');
    expect(() => validarFicha({ nome: 'A', tipoComida: 'doce', descricao: 'x', whatsapp: '123', responsavelNome: 'Maria Silva', cpf: '52998224725', endereco: 'Rua das Flores, 10', placa: 'ABC1D23', tipoVeiculo: 'van', marcaVeiculo: 'Mercedes-Benz', modeloVeiculo: 'Sprinter 415', corVeiculo: 'Branco' })).toThrow('WhatsApp');
  });

  it('salva, atualiza e lê a ficha da própria pessoa', async () => {
    expect(await lerFicha(app, org.id, pessoa.id)).toBeNull();
    const base = { nome: 'Truck Azul', whatsapp: '19999990000', responsavelNome: 'Maria Silva', cpf: '52998224725', endereco: 'Rua das Flores, 10', placa: 'ABC1D23', tipoVeiculo: 'van', marcaVeiculo: 'Mercedes-Benz', modeloVeiculo: 'Sprinter 415', corVeiculo: 'Branco' };
    await salvarFicha(app, org.id, pessoa.id, { ...base, tipoComida: 'doce', descricao: 'Bolo', aceiteRegulamento: true, tiposAlimento: ['doces'] });
    await salvarFicha(app, org.id, pessoa.id, { ...base, tipoComida: 'salgado', descricao: 'Brigadeiro', cpf: '', tiposAlimento: ['doces', 'pudim', 'doces'], tiposPrincipais: ['doces'], aceiteRegulamento: true });
    const f = await lerFicha(app, org.id, pessoa.id);
    expect(f).toEqual({
      nome: 'Truck Azul', tipoComida: 'doce', tiposPrincipais: ['doces'], tiposAlimento: ['doces', 'pudim'], descricao: 'Brigadeiro', whatsapp: '19999990000', cardapioUrl: null, cardapioPdfNome: null, cardapioPdfUrl: null,
      responsavelNome: 'Maria Silva', cpfFinal: '25', cpfMascarado: '529.***.***-25', endereco: 'Rua das Flores, 10', placa: 'ABC1D23', tipoVeiculo: 'van', marcaVeiculo: 'Mercedes-Benz', modeloVeiculo: 'Sprinter 415', corVeiculo: 'Branco', documentoNome: null, situacaoCadastro: 'em_analise', motivoCorrecao: null, horario: null,
      comercial: { especialidade: null, instagram: null, formasPagamento: [], aceitaEncomendas: null, fazEntrega: null, observacaoComercial: null, whatsappDivulgacao: false },
    });
    // WhatsApp só é publicado com autorização expressa do fornecedor.
    expect(descricaoEvento(f!)).not.toContain('wa.me');
    expect(descricaoEvento({ ...f!, comercial: { ...f!.comercial, whatsappDivulgacao: true } })).toContain('https://wa.me/5519999990000?text=');
  });

  it('salva dados e horários juntos e rejeita todo o envio se o horário for inválido', async () => {
    const p = await novoUsuario('ficha_horario_unico');
    const base = { nome: 'Truck Horário', tipoComida: 'doce', descricao: 'Bolo', whatsapp: '19999990000', responsavelNome: 'Maria Silva', cpf: '52998224725', endereco: 'Rua das Flores, 10', placa: 'ABC1D23', tipoVeiculo: 'van', marcaVeiculo: 'Mercedes-Benz', modeloVeiculo: 'Sprinter 415', corVeiculo: 'Branco' };
    const padrao = horarioPadraoFornecedor({ horaInicio: 18, horaFim: 22 });
    expect(padrao).toEqual({ inicio: '18:00', fim: '22:00' });
    await salvarFicha(app, org.id, p.id, { ...base, aceiteRegulamento: true, horario: padrao });
    expect((await lerFicha(app, org.id, p.id))?.horario).toEqual(padrao);
    await salvarFicha(app, org.id, p.id, { ...base, descricao: 'Torta', tipoComida: 'salgado', cpf: '', horario: { inicio: '19:00', fim: '21:30' } });
    expect(await lerFicha(app, org.id, p.id)).toMatchObject({ descricao: 'Torta', tipoComida: 'doce', horario: { inicio: '19:00', fim: '21:30' } });
    await expect(salvarFicha(app, org.id, p.id, { ...base, descricao: 'Não salvar', horario: { inicio: '17:00', fim: '22:00' } })).rejects.toThrow('entre 18h e 22h');
    expect(await lerFicha(app, org.id, p.id)).toMatchObject({ descricao: 'Torta', horario: { inicio: '19:00', fim: '21:30' } });
    await salvarFicha(app, org.id, p.id, { ...base, descricao: 'Bolo de novo' });
    expect((await lerFicha(app, org.id, p.id))?.horario).toEqual({ inicio: '19:00', fim: '21:30' });
  });

  it('mantém os valores comerciais retirados do portal ao salvar outros dados', async () => {
    const p = await novoUsuario('ficha_campos_ocultos');
    const base = { nome: 'Truck Comercial', tipoComida: 'doce', descricao: 'Bolo', whatsapp: '19999990000', responsavelNome: 'Maria Silva', cpf: '52998224725', endereco: 'Rua das Flores, 10', placa: 'ABC1D23', tipoVeiculo: 'van', marcaVeiculo: 'Mercedes-Benz', modeloVeiculo: 'Sprinter 415', corVeiculo: 'Branco' };
    await salvarFicha(app, org.id, p.id, { ...base, aceiteRegulamento: true, comercial: validarComercial({ especialidade: 'Bolos', fazEntrega: 'sim' }) });
    await salvarFicha(app, org.id, p.id, { ...base, preservarEspecialidadeEntrega: true, comercial: validarComercial({ instagram: '@meutruck' }) });
    expect((await lerFicha(app, org.id, p.id))?.comercial).toMatchObject({ especialidade: 'Bolos', fazEntrega: true, instagram: 'meutruck' });
  });

  it('gera a descrição inicial pelos tipos e preserva os dados antigos ocultos', async () => {
    const p = await novoUsuario('ficha_tipos_resumo');
    const base = { nome: 'Truck Comercial', tipoComida: 'doce', descricao: '', whatsapp: '19999990000', responsavelNome: 'Maria Silva', cpf: '52998224725', endereco: 'Rua das Flores, 10', placa: 'ABC1D23', tipoVeiculo: 'van', marcaVeiculo: 'Mercedes-Benz', modeloVeiculo: 'Sprinter 415', corVeiculo: 'Branco' };
    await salvarFicha(app, org.id, p.id, { ...base, aceiteRegulamento: true, tiposAlimento: ['acai', 'wraps'], preservarDescricaoEncomendas: true });
    expect((await lerFicha(app, org.id, p.id))?.descricao).toBe('Açaí, Wraps');
    // Simula dados comerciais legados gravados antes da retirada dos campos.
    await salvarFicha(app, org.id, p.id, { ...base, descricao: 'Açaí, Wraps', comercial: validarComercial({ aceitaEncomendas: 'sim', observacaoComercial: 'Pedidos' }) });
    await salvarFicha(app, org.id, p.id, { ...base, tiposAlimento: ['pizza'], preservarDescricaoEncomendas: true, comercial: validarComercial({ instagram: '@meutruck' }) });
    expect(await lerFicha(app, org.id, p.id)).toMatchObject({ descricao: 'Açaí, Wraps', tiposAlimento: ['pizza'], comercial: { aceitaEncomendas: true, observacaoComercial: 'Pedidos', instagram: 'meutruck' } });
    await expect(salvarFicha(app, org.id, p.id, { ...base, tiposAlimento: ['pizza'], preservarDescricaoEncomendas: true, somenteDocumentoPdf: true }, { nome: 'documento.pdf', dados: Buffer.from([0xff, 0xd8, 0xff, 0xe0]) })).rejects.toThrow('Anexe um documento PDF');
    await salvarFicha(app, org.id, p.id, { ...base, tiposAlimento: ['pizza'], preservarDescricaoEncomendas: true, somenteDocumentoPdf: true }, { nome: 'documento.pdf', dados: Buffer.from('%PDF-1.4\n%%EOF') });
    expect((await lerFicha(app, org.id, p.id))?.documentoNome).toBe('documento.pdf');
  });

  it('valida uma lista padronizada de tipos de comida', () => {
    expect(validarTiposAlimento(['acai', 'wraps', 'acai'])).toEqual(['acai', 'wraps']);
    expect(() => validarTiposAlimento(['inventado'])).toThrow('tipos de comida válidos');
    expect(() => validarTiposAlimento(['constructor'])).toThrow('tipos de comida válidos');
  });

  it('a cor do veículo é obrigatória e fica gravada na ficha', async () => {
    const p = await novoUsuario('ficha_cor');
    const base = { nome: 'Truck Azul', tipoComida: 'doce', descricao: 'Bolo', whatsapp: '19999990000', responsavelNome: 'Maria Silva', cpf: '52998224725', endereco: 'Rua das Flores, 10', placa: 'ABC1D23', tipoVeiculo: 'van', marcaVeiculo: 'Mercedes-Benz', modeloVeiculo: 'Sprinter 415', corVeiculo: 'Branco' };
    await expect(salvarFicha(app, org.id, p.id, { ...base, corVeiculo: ' ', aceiteRegulamento: true })).rejects.toThrow('cor do veículo');
    await salvarFicha(app, org.id, p.id, { ...base, corVeiculo: ' Azul ', aceiteRegulamento: true });
    expect((await lerFicha(app, org.id, p.id))?.corVeiculo).toBe('Azul');
  });

  // A ficha é só preenchimento e aprovação. A ciência das regras saiu daqui e passou a ser
  // confirmada a cada agendamento, onde é a data concreta que está sendo assumida.
  it('cria a ficha sem pedir aceite de regulamento', async () => {
    const outra = await novoUsuario('aceite');
    const base = { nome: 'Truck Verde', tipoComida: 'livre', descricao: 'Pipoca', whatsapp: '19999990000', responsavelNome: 'Maria Silva', cpf: '52998224725', endereco: 'Rua das Flores, 10', placa: 'ABC1D23', tipoVeiculo: 'van', marcaVeiculo: 'Mercedes-Benz', modeloVeiculo: 'Sprinter 415', corVeiculo: 'Branco' };
    await salvarFicha(app, org.id, outra.id, base);
    expect((await lerFicha(app, org.id, outra.id))!.nome).toBe('Truck Verde');
    await salvarFicha(app, org.id, outra.id, { ...base, descricao: 'Pipoca doce' });
    expect((await lerFicha(app, org.id, outra.id))!.descricao).toBe('Pipoca doce');
  });

  it('a ficha nova nasce sem data de aceite; o agendamento é que grava a ciência das regras', async () => {
    const outra = await novoUsuario('ciencia');
    await salvarFicha(app, org.id, outra.id, { nome: 'Truck Azul', tipoComida: 'livre', descricao: 'Churros', whatsapp: '19999990001', responsavelNome: 'João Souza', cpf: '52998224725', endereco: 'Rua B, 20', placa: 'XYZ4E56', tipoVeiculo: 'van', marcaVeiculo: 'Fiat', modeloVeiculo: 'Ducato', corVeiculo: 'Azul' });
    const antes = await bancos.dono.query('SELECT regulamento_aceito_em FROM servicos.fichas_food_truck WHERE usuario_id = $1', [outra.id]);
    expect(antes.rows[0].regulamento_aceito_em).toBeNull();
    await comOrganizacao(app, org.id, (c) => registrarCienciaDoAgendamento(c, org.id, outra.id));
    const depois = await bancos.dono.query('SELECT regulamento_aceito_em FROM servicos.fichas_food_truck WHERE usuario_id = $1', [outra.id]);
    expect(depois.rows[0].regulamento_aceito_em).not.toBeNull();
  });

  it('o agendamento usa a categoria da ficha e respeita o limite', async () => {
    const data = '2030-07-01';
    expect(await primeiroAgendamentoFornecedor(app, org.id, pessoa.id)).toBeNull();
    const f = (await lerFicha(app, org.id, pessoa.id))!;
    await bancos.dono.query("UPDATE servicos.fichas_food_truck SET situacao_cadastro = 'aprovado' WHERE usuario_id = $1", [pessoa.id]);
    await agendarFoodTruck(app, org.id, { data, categoria: f.tipoComida, nome: f.nome, agendadoPor: pessoa.id });
    expect((await vagasDoDia(app, org.id, data)).doce).toBe(0);
    expect(await primeiroAgendamentoFornecedor(app, org.id, pessoa.id)).toBe(data);
    await agendarFoodTruck(app, org.id, { data: '2030-06-01', categoria: f.tipoComida, nome: f.nome, agendadoPor: pessoa.id });
    expect(await primeiroAgendamentoFornecedor(app, org.id, pessoa.id)).toBe('2030-06-01');
    const semVisitas = await novoUsuario('ficha_sem_visitas');
    expect(await primeiroAgendamentoFornecedor(app, org.id, semVisitas.id)).toBeNull();
  });

  it('a ficha de uma organização não aparece em outra', async () => {
    const outra = await novaOrganizacao();
    expect(await lerFicha(app, outra.id, pessoa.id)).toBeNull();
    expect(await primeiroAgendamentoFornecedor(app, outra.id, pessoa.id)).toBeNull();
  });

  it('horário de atendimento do fornecedor fica dentro da faixa da Parametrização', async () => {
    const faixa = { horaInicio: 18, horaFim: 22 };
    expect(validarHorarioFornecedor('', '', faixa)).toBeNull();
    expect(validarHorarioFornecedor('18:30', '21:00', faixa)).toEqual({ inicio: '18:30', fim: '21:00' });
    expect(() => validarHorarioFornecedor('17:00', '21:00', faixa)).toThrow('entre 18h e 22h');
    expect(() => validarHorarioFornecedor('19:00', '22:30', faixa)).toThrow('entre 18h e 22h');
    expect(() => validarHorarioFornecedor('20:00', '19:00', faixa)).toThrow('depois do início');
    expect(() => validarHorarioFornecedor('19:00', '', faixa)).toThrow('início e de término');
    await salvarHorarioFicha(app, org.id, pessoa.id, '19:00', '21:30');
    expect((await lerFicha(app, org.id, pessoa.id))?.horario).toEqual({ inicio: '19:00', fim: '21:30' });
    await salvarHorarioFicha(app, org.id, pessoa.id, '', '');
    expect((await lerFicha(app, org.id, pessoa.id))?.horario).toBeNull();
  });
});

describe('veículo do Food Truck (portaria)', () => {
  const base = { nome: 'Truck Verde', tipoComida: 'livre', descricao: 'Pipoca', whatsapp: '19999990000', responsavelNome: 'Maria Silva', cpf: '52998224725', endereco: 'Rua das Flores, 10', placa: 'ABC1D23', tipoVeiculo: 'van', marcaVeiculo: 'Mercedes-Benz', modeloVeiculo: 'Sprinter 415', corVeiculo: 'Branco' };

  it('exige tipo, marca e modelo do veículo', () => {
    expect(() => validarFicha({ ...base, tipoVeiculo: '' })).toThrow('tipo do veículo');
    expect(() => validarFicha({ ...base, marcaVeiculo: ' ' })).toThrow('marca');
    expect(() => validarFicha({ ...base, modeloVeiculo: '', corVeiculo: 'Branco' })).toThrow('modelo');
  });

  it('aceita apenas os tipos de veículo listados', () => {
    expect(() => validarFicha({ ...base, tipoVeiculo: 'bicicleta' })).toThrow('tipo do veículo');
    expect(validarFicha(base).tipoVeiculo).toBe('van');
  });
});
