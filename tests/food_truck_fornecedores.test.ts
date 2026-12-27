import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bancos, fecharBancos, novaOrganizacao, novoUsuario } from './apoio.js';
import { comOrganizacao } from '../src/nucleo/db.js';
import { adicionarParticipante } from '../src/identidade/participacoes.js';
import { criarLicenca, definirModulo } from '../src/plataforma/servico.js';
import { cadastrarFornecedorAdmin, excluirFornecedorAdmin, fichaFornecedorAdmin, listarFornecedores } from '../src/servicos/food_truck_fornecedores.js';
import { editarFichaAdmin, lerFicha, validarComercial, dadosPublicacaoDaFicha } from '../src/servicos/food_truck_ficha.js';
import { enviarEmailTesteFoodTruck, type Aviso } from '../src/servicos/food_truck_automacao.js';
import { telefoneFt } from '../src/site/admin/rotulos_food_truck.js';

const app = bancos.app;
const HOJE = '2033-04-10';

describe('central de Food Trucks (fase 2): fornecedores', () => {
  let org: Awaited<ReturnType<typeof novaOrganizacao>>;
  let gestor: { id: string };
  let morador: { id: string };
  let alfa: { id: string };
  let beta: { id: string };

  async function ficha(nome: string, tipo: string, extra: string) {
    const u = await novoUsuario('ft-forn');
    await comOrganizacao(app, org.id, (c) => c.query(
      `INSERT INTO servicos.fichas_food_truck (organizacao_id, usuario_id, nome, tipo_comida, descricao, whatsapp, responsavel_nome, endereco)
       VALUES ($1, $2, $3, $4, 'Descrição sintética', '11999990000', $5, 'Rua Sintética, 1')`,
      [org.id, u.id, nome, tipo, extra],
    ));
    return u;
  }

  beforeAll(async () => {
    org = await novaOrganizacao();
    await criarLicenca(bancos.plataforma, { organizacaoId: org.id, tipo: 'especial', modulos: ['portal_morador'], validaDe: '2020-01-01' });
    await definirModulo(bancos.plataforma, org.id, 'portal_morador', true);
    const g = await novoUsuario('gestor-forn');
    await adicionarParticipante(app, { organizacaoId: org.id, usuarioId: org.admin.id }, { email: g.email, papeis: ['administrador'] });
    gestor = g;
    const m = await novoUsuario('morador-forn');
    await adicionarParticipante(app, { organizacaoId: org.id, usuarioId: org.admin.id }, { email: m.email, papeis: ['morador'] });
    morador = m;
    alfa = await ficha('Truck Alfa', 'salgado', 'Responsável Um');
    beta = await ficha('Doces Beta', 'doce', 'Responsável Dois');
    await bancos.dono.query(`UPDATE servicos.fichas_food_truck SET bloqueado_ate = '2033-05-01', bloqueios_aplicados = 1 WHERE usuario_id = $1`, [beta.id]);
    await comOrganizacao(app, org.id, (c) => c.query(
      `INSERT INTO servicos.agendamentos_food_truck (organizacao_id, data, categoria, nome, agendado_por, estado) VALUES
         ($1, '2033-04-01', 'salgado', 'Truck Alfa', $2, 'confirmada'),
         ($1, '2033-04-03', 'salgado', 'Truck Alfa', $2, 'falta'),
         ($1, '2033-04-15', 'salgado', 'Truck Alfa', $2, 'agendada')`,
      [org.id, alfa.id],
    ));
  });
  afterAll(fecharBancos);

  it('filtra por busca, categoria, cadastro, documento e situação operacional', async () => {
    const ctx = { organizacaoId: org.id, usuarioId: gestor.id };
    expect((await listarFornecedores(app, ctx, HOJE)).map((f) => f.nome)).toEqual(['Doces Beta', 'Truck Alfa']);
    expect((await listarFornecedores(app, ctx, HOJE, { busca: 'dois' })).map((f) => f.nome)).toEqual(['Doces Beta']);
    expect((await listarFornecedores(app, ctx, HOJE, { busca: '%' }))).toEqual([]);
    expect((await listarFornecedores(app, ctx, HOJE, { categoria: 'salgado' })).map((f) => f.nome)).toEqual(['Truck Alfa']);
    expect((await listarFornecedores(app, ctx, HOJE, { cadastro: 'completo' }))).toEqual([]);
    expect((await listarFornecedores(app, ctx, HOJE, { documento: 'pendente' }))).toHaveLength(2);
    const bloqueados = await listarFornecedores(app, ctx, HOJE, { operacional: 'bloqueado' });
    expect(bloqueados.map((f) => [f.nome, f.bloqueadoAte])).toEqual([['Doces Beta', '2033-05-01']]);
    const [a] = await listarFornecedores(app, ctx, HOJE, { busca: 'alfa' });
    expect(a).toMatchObject({ proximaVisita: '2033-04-15', visitasRealizadas: 1, operacional: 'liberado', cadastroCompleto: false });
  });

  it('filtra pelos tipos de comida independentemente da categoria', async () => {
    const ctx = { organizacaoId: org.id, usuarioId: gestor.id };
    await comOrganizacao(app, org.id, (c) => c.query('UPDATE servicos.fichas_food_truck SET tipos_alimento = $2 WHERE usuario_id = $1', [alfa.id, ['lanches', 'wraps']]));
    expect((await listarFornecedores(app, ctx, HOJE, { tipoAlimento: 'wraps' })).map((f) => f.nome)).toEqual(['Truck Alfa']);
    expect((await listarFornecedores(app, ctx, HOJE, { tipoAlimento: 'lanches' })).map((f) => f.nome)).toEqual(['Truck Alfa']);
    expect((await listarFornecedores(app, ctx, HOJE, { tipoAlimento: 'nao_classificado' })).map((f) => f.nome)).toEqual(['Doces Beta']);
    expect((await fichaFornecedorAdmin(app, ctx, alfa.id, HOJE))?.tiposAlimento).toEqual(['lanches', 'wraps']);
  });

  it('ficha traz histórico, faltas e restrições', async () => {
    const f = await fichaFornecedorAdmin(app, { organizacaoId: org.id, usuarioId: gestor.id }, alfa.id, HOJE);
    expect(f?.visitas.map((v) => v.estado)).toEqual(['agendada', 'falta', 'confirmada']);
    expect(f?.faltasRegistradas).toBe(1);
    const email = (await bancos.dono.query('SELECT email FROM identidade.usuarios WHERE id = $1', [alfa.id])).rows[0].email;
    expect(f?.email).toBe(email);
    // Endereço é dado pessoal: só aparece com food_truck.documentos, que o administrador comum não tem.
    expect(f?.endereco).toBeNull();
    expect(await fichaFornecedorAdmin(app, { organizacaoId: org.id, usuarioId: gestor.id }, gestor.id, HOJE)).toBeNull();
  });

  it('exige food_truck.gerenciar e não vê outra organização', async () => {
    await expect(listarFornecedores(app, { organizacaoId: org.id, usuarioId: morador.id }, HOJE)).rejects.toThrow();
    await expect(fichaFornecedorAdmin(app, { organizacaoId: org.id, usuarioId: morador.id }, alfa.id, HOJE)).rejects.toThrow();
    const outra = await novaOrganizacao();
    await criarLicenca(bancos.plataforma, { organizacaoId: outra.id, tipo: 'especial', modulos: ['portal_morador'], validaDe: '2020-01-01' });
    await definirModulo(bancos.plataforma, outra.id, 'portal_morador', true);
    expect(await fichaFornecedorAdmin(app, { organizacaoId: outra.id, usuarioId: outra.admin.id }, alfa.id, HOJE)).toBeNull();
  });

  it('formata o WhatsApp', () => {
    expect(telefoneFt('11999990000')).toBe('(11) 99999-0000');
    expect(telefoneFt('5511999990000')).toBe('(11) 99999-0000');
  });

  it('cadastra fornecedor pela administração, em análise, e recusa duplicado e morador', async () => {
    const ctx = { organizacaoId: org.id, usuarioId: gestor.id };
    const email = `novo-forn-${Date.now()}@exemplo.test`;
    const id = await cadastrarFornecedorAdmin(app, ctx, { nome: 'Truck Gama', categoria: 'doce', email, whatsapp: '(17) 99999-0000' });
    const f = (await listarFornecedores(app, ctx, HOJE, { busca: 'Gama' }))[0];
    expect(f.usuarioId).toBe(id);
    expect(f.situacaoCadastro).toBe('em_analise');
    expect(f.whatsapp).toBe('17999990000');
    await expect(cadastrarFornecedorAdmin(app, ctx, { nome: 'Outro', categoria: 'doce', email, whatsapp: '17999990000' })).rejects.toThrow(/já está cadastrado/);
    await expect(cadastrarFornecedorAdmin(app, ctx, { nome: 'X', categoria: 'doce', email: 'a@b.test', whatsapp: '17999990000' })).rejects.toThrow(/nome/);
    await expect(cadastrarFornecedorAdmin(app, { organizacaoId: org.id, usuarioId: morador.id }, { nome: 'Truck Delta', categoria: 'doce', email: `d-${Date.now()}@exemplo.test`, whatsapp: '17999990000' })).rejects.toThrow();
  });

  it('exclui só fornecedor sem histórico', async () => {
    const ctx = { organizacaoId: org.id, usuarioId: gestor.id };
    const id = await cadastrarFornecedorAdmin(app, ctx, { nome: 'Truck Teste', categoria: 'livre', email: `exc-${Date.now()}@exemplo.test`, whatsapp: '17999990000' });
    await expect(excluirFornecedorAdmin(app, { organizacaoId: org.id, usuarioId: morador.id }, id)).rejects.toThrow();
    await expect(excluirFornecedorAdmin(app, ctx, alfa.id)).rejects.toThrow(/histórico/);
    await excluirFornecedorAdmin(app, ctx, id);
    expect(await listarFornecedores(app, ctx, HOJE, { busca: 'Truck Teste' })).toEqual([]);
    await expect(excluirFornecedorAdmin(app, ctx, id)).rejects.toThrow(/não encontrado/);
  });

  it('marca inativo após 90 dias sem agendar e volta a ativo ao agendar', async () => {
    const ctx = { organizacaoId: org.id, usuarioId: gestor.id };
    // Truck Alfa: visitas em abril/2033 (dentro de 90 dias de HOJE). Doces Beta: nunca agendou e a conta é anterior a 90 dias.
    let lista = await listarFornecedores(app, ctx, HOJE);
    expect(lista.find((f) => f.nome === 'Truck Alfa')?.ativo).toBe(true);
    expect(lista.find((f) => f.nome === 'Doces Beta')?.ativo).toBe(false);
    // Recém-cadastrado que nunca agendou conta como ativo (data do cadastro da conta).
    const hojeReal = new Date().toISOString().slice(0, 10);
    expect((await listarFornecedores(app, ctx, hojeReal, { busca: 'Doces Beta' }))[0].ativo).toBe(true);
    // 200 dias depois, sem nada novo: os dois ficam inativos.
    const depois = '2033-10-27';
    lista = await listarFornecedores(app, ctx, depois, { atividade: 'inativo' });
    expect(lista.map((f) => f.nome)).toEqual(expect.arrayContaining(['Doces Beta', 'Truck Alfa']));
    // Agendou de novo: volta a ativo.
    await comOrganizacao(app, org.id, (c) => c.query(
      `INSERT INTO servicos.agendamentos_food_truck (organizacao_id, data, categoria, nome, agendado_por, estado) VALUES ($1, '2033-11-05', 'doce', 'Doces Beta', $2, 'agendada')`,
      [org.id, beta.id],
    ));
    lista = await listarFornecedores(app, ctx, depois, { atividade: 'ativo' });
    expect(lista.map((f) => f.nome)).toContain('Doces Beta');
    expect(lista.map((f) => f.nome)).not.toContain('Truck Alfa');
  });

  it('administração edita a ficha a pedido do fornecedor; endereço e CPF só com documentos', async () => {
    const ctx = { organizacaoId: org.id, usuarioId: gestor.id };
    const id = await cadastrarFornecedorAdmin(app, ctx, { nome: 'Truck Edita', categoria: 'doce', email: `ed-${Date.now()}@exemplo.test`, whatsapp: '17999990000' });
    const base = { nome: 'Truck Editado', tipoComida: 'salgado', descricao: 'Pastel', whatsapp: '(17) 98888-0000', cardapioUrl: '', responsavelNome: 'Ana Souza',
      placa: 'abc-1d23', tipoVeiculo: 'van', marcaVeiculo: 'Fiat', modeloVeiculo: 'Ducato', corVeiculo: 'Branco', horaInicio: '18:30', horaFim: '21:30' };
    await comOrganizacao(app, org.id, (c) => c.query('UPDATE servicos.fichas_food_truck SET faz_entrega = true WHERE usuario_id = $1', [id]));
    await editarFichaAdmin(app, ctx, id, { ...base, comercial: validarComercial({ formasPagamento: ['pix'] }) });
    const f = await lerFicha(app, org.id, id);
    expect(f?.comercial.fazEntrega).toBe(true); // histórico preservado ao salvar os outros campos
    expect(dadosPublicacaoDaFicha(f!, HOJE).fazEntrega).toBeNull();
    expect(f).toMatchObject({ nome: 'Truck Editado', tipoComida: 'salgado', whatsapp: '17988880000', placa: 'ABC1D23', responsavelNome: 'Ana Souza', horario: { inicio: '18:30', fim: '21:30' } });
    await expect(editarFichaAdmin(app, ctx, id, { ...base, placa: 'XX' })).rejects.toThrow('Placa');
    await expect(editarFichaAdmin(app, ctx, id, { ...base, cpf: '111' })).rejects.toThrow('CPF');
    await expect(editarFichaAdmin(app, { organizacaoId: org.id, usuarioId: morador.id }, id, base)).rejects.toThrow();
    const aud = await bancos.dono.query("SELECT dados FROM auditoria.eventos WHERE acao = 'ficha_food_truck_editada_pela_administracao' AND alvo_id = $1", [id]);
    expect(aud.rows[0].dados.campos).toEqual(expect.arrayContaining(['nome', 'tipo_comida', 'whatsapp', 'placa', 'horario']));
  });

  it('e-mail de teste do lembrete: só para a gestão, com e-mail válido e o texto real marcado como teste', async () => {
    const envios: Aviso[] = [];
    const enviar = async (a: Aviso) => { envios.push(a); };
    await enviarEmailTesteFoodTruck(app, { organizacaoId: org.id, usuarioId: gestor.id }, 'Teste@Exemplo.test', enviar);
    expect(envios).toHaveLength(1);
    expect(envios[0]).toMatchObject({ para: 'teste@exemplo.test', assunto: '[TESTE] Confirme sua visita de hoje' });
    expect(envios[0]!.texto).toContain('Prazo para confirmação ou cancelamento');
    expect(envios[0]!.html).toContain('Mensagem de teste enviada pela Administração');
    await expect(enviarEmailTesteFoodTruck(app, { organizacaoId: org.id, usuarioId: gestor.id }, 'invalido', enviar)).rejects.toThrow('e-mail válido');
    await expect(enviarEmailTesteFoodTruck(app, { organizacaoId: org.id, usuarioId: morador.id }, 'a@b.test', enviar)).rejects.toThrow();
    expect(envios).toHaveLength(1);
  });
});
