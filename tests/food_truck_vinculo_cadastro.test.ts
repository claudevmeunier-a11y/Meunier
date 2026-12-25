import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bancos, curto, fecharBancos, novaOrganizacao, novoUsuario } from './apoio.js';
import { adicionarParticipante } from '../src/identidade/participacoes.js';
import { criarLicenca, definirModulo } from '../src/plataforma/servico.js';
import { comOrganizacao } from '../src/nucleo/db.js';
import { ErroValidacao } from '../src/nucleo/erros.js';
import { salvarFicha } from '../src/servicos/food_truck_ficha.js';
import { agendarFoodTruck } from '../src/servicos/food_truck.js';
import { processarPedidoCadastroEmail, type MensagemRecebida } from '../src/servicos/food_truck_cadastro_email.js';
import { candidatosParaVinculo, pedidosAguardandoVinculo, vincularPedidoAFicha } from '../src/servicos/food_truck_vinculo_cadastro.js';

const app = bancos.app;
const OPCOES = { urlPublica: 'https://site.teste.invalid', dominioProprio: 'associacao.invalid' };

describe('Food Truck: vínculo de pedido por e-mail a ficha existente', () => {
  let org: Awaited<ReturnType<typeof novaOrganizacao>>;
  let gestor: { organizacaoId: string; usuarioId: string };
  /** Fornecedor cadastrado pelo grupo de WhatsApp, sem o e-mail dele: ficha com histórico e e-mail provisório. */
  let antigo: { id: string; email: string };
  const envio = {
    responder: async () => {},
    avisarAdministracao: async () => {},
  };
  const msg = (de: string): MensagemRecebida => ({ mensagemId: `<${curto()}@mail.invalid>`, de, nome: 'Truck Sintético' });
  const emailDe = async (id: string) => (await bancos.dono.query('SELECT email FROM identidade.usuarios WHERE id = $1', [id])).rows[0].email as string;

  beforeAll(async () => {
    org = await novaOrganizacao();
    await criarLicenca(bancos.plataforma, { organizacaoId: org.id, tipo: 'especial', modulos: ['portal_morador'], validaDe: '2020-01-01' });
    await definirModulo(bancos.plataforma, org.id, 'portal_morador', true);
    const g = await novoUsuario('gestor-vinculo');
    await adicionarParticipante(app, { organizacaoId: org.id, usuarioId: org.admin.id }, { email: g.email, papeis: ['administrador'] });
    gestor = { organizacaoId: org.id, usuarioId: g.id };
    antigo = await novoUsuario('ft_antigo');
    await adicionarParticipante(app, { organizacaoId: org.id, usuarioId: org.admin.id }, { email: antigo.email, papeis: ['food_truck'] });
    await salvarFicha(app, org.id, antigo.id, {
      nome: 'Esfiharia Sintética', tipoComida: 'salgado', descricao: 'Esfihas', whatsapp: '19999991111',
      responsavelNome: 'Ana Souza', cpf: '52998224725', endereco: 'Rua A, 1', placa: 'ABC1D23',
      tipoVeiculo: 'van', marcaVeiculo: 'Fiat', modeloVeiculo: 'Ducato', corVeiculo: 'Branca', aceiteRegulamento: true,
    });
    await bancos.dono.query("UPDATE servicos.fichas_food_truck SET situacao_cadastro = 'aprovado' WHERE usuario_id = $1", [antigo.id]);
    // Histórico real: é isso que o vínculo precisa preservar.
    await agendarFoodTruck(app, org.id, { data: '2031-03-12', categoria: 'salgado', nome: 'Esfiharia Sintética', agendadoPor: antigo.id });
    // E-mail provisório, como os fornecedores vindos do grupo de WhatsApp.
    await bancos.dono.query("UPDATE identidade.usuarios SET email = 'pendente.' || id || '@invalido.local' WHERE id = $1", [antigo.id]);
  });
  afterAll(fecharBancos);

  it('lista o pedido novo e sugere primeiro a ficha de mesmo WhatsApp', async () => {
    const email = `esfiha-${curto()}@fornecedor.invalid`;
    const r = await processarPedidoCadastroEmail(app, org.id, msg(`Esfiharia <${email}>`), envio, OPCOES);
    expect(r.resultado).toBe('conta_criada');
    const novoId = (r as { usuarioId: string }).usuarioId;
    // O fornecedor preenche a ficha com o mesmo WhatsApp da ficha antiga.
    await salvarFicha(app, org.id, novoId, {
      nome: 'Esfiharia Sintética', tipoComida: 'salgado', descricao: 'Esfihas', whatsapp: '19999991111',
      responsavelNome: 'Ana Souza', cpf: '52998224725', endereco: 'Rua A, 1', placa: 'ABC1D23',
      tipoVeiculo: 'van', marcaVeiculo: 'Fiat', modeloVeiculo: 'Ducato', corVeiculo: 'Branca', aceiteRegulamento: true,
    });

    const pedidos = await pedidosAguardandoVinculo(app, gestor);
    expect(pedidos.map((p) => p.usuarioId)).toContain(novoId);

    const candidatos = await candidatosParaVinculo(app, gestor, novoId);
    expect(candidatos[0].usuarioId).toBe(antigo.id);
    expect(candidatos[0].mesmoWhatsapp).toBe(true);
    // A Administração vê o que seria preservado.
    expect(candidatos[0].visitasFuturas).toBe(1);
  });

  it('passa o e-mail verdadeiro para a ficha antiga, preserva o histórico e remove a conta duplicada', async () => {
    const email = `vinculo-${curto()}@fornecedor.invalid`;
    const r = await processarPedidoCadastroEmail(app, org.id, msg(`Esfiharia <${email}>`), envio, OPCOES);
    const novoId = (r as { usuarioId: string }).usuarioId;

    const resultado = await vincularPedidoAFicha(app, gestor, { novoUsuarioId: novoId, fichaUsuarioId: antigo.id });
    expect(resultado.email).toBe(email);
    expect(resultado.link).toBeTruthy();

    // A ficha antiga responde pelo e-mail verdadeiro.
    expect(await emailDe(antigo.id)).toBe(email);
    // A conta do pedido saiu da organização e não ficou com o endereço.
    expect(await emailDe(novoId)).not.toBe(email);
    const vinculo = (await bancos.dono.query(
      'SELECT excluido_em FROM identidade.participacoes WHERE organizacao_id = $1 AND usuario_id = $2', [org.id, novoId])).rows[0];
    expect(vinculo.excluido_em).not.toBeNull();
    // Histórico e ficha única continuam na conta antiga.
    const visitas = (await comOrganizacao(app, org.id, (c) => c.query(
      'SELECT count(*)::int AS n FROM servicos.agendamentos_food_truck WHERE organizacao_id = $1 AND agendado_por = $2', [org.id, antigo.id]))).rows[0].n;
    expect(visitas).toBe(1);
    const fichas = (await bancos.dono.query(
      'SELECT count(*)::int AS n FROM servicos.fichas_food_truck WHERE organizacao_id = $1 AND usuario_id = $2', [org.id, novoId])).rows[0].n;
    expect(fichas).toBe(0);
    // O vínculo fica na auditoria.
    const evento = (await bancos.dono.query(
      "SELECT 1 FROM auditoria.eventos WHERE organizacao_id = $1 AND acao = 'pedido_food_truck_vinculado_a_ficha' AND alvo_id = $2", [org.id, antigo.id])).rowCount;
    expect(evento).toBe(1);
  });

  it('recusa vincular a conta que já tem histórico, para não perder visitas', async () => {
    const email = `comhist-${curto()}@fornecedor.invalid`;
    const r = await processarPedidoCadastroEmail(app, org.id, msg(`Outro <${email}>`), envio, OPCOES);
    const novoId = (r as { usuarioId: string }).usuarioId;
    await salvarFicha(app, org.id, novoId, {
      nome: 'Outro Truck', tipoComida: 'doce', descricao: 'Bolos', whatsapp: '19999992222',
      responsavelNome: 'Joao Lima', cpf: '52998224725', endereco: 'Rua B, 2', placa: 'XYZ9A88',
      tipoVeiculo: 'van', marcaVeiculo: 'Fiat', modeloVeiculo: 'Ducato', corVeiculo: 'Preta', aceiteRegulamento: true,
    });
    await bancos.dono.query("UPDATE servicos.fichas_food_truck SET situacao_cadastro = 'aprovado' WHERE usuario_id = $1", [novoId]);
    await agendarFoodTruck(app, org.id, { data: '2031-04-09', categoria: 'doce', nome: 'Outro Truck', agendadoPor: novoId });

    await expect(vincularPedidoAFicha(app, gestor, { novoUsuarioId: novoId, fichaUsuarioId: antigo.id }))
      .rejects.toThrow(ErroValidacao);
  });

  it('recusa vincular a ficha a ela mesma', async () => {
    await expect(vincularPedidoAFicha(app, gestor, { novoUsuarioId: antigo.id, fichaUsuarioId: antigo.id }))
      .rejects.toThrow('ficha diferente');
  });
});
