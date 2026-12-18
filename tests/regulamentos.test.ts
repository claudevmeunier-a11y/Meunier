import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bancos, fecharBancos, novaOrganizacao, novoUsuario } from './apoio.js';
import { adicionarParticipante } from '../src/identidade/participacoes.js';
import { salvarFicha } from '../src/servicos/food_truck_ficha.js';
import { agendarFoodTruck } from '../src/servicos/food_truck.js';
import { aceitarConvocacao, entrarNaFila } from '../src/servicos/food_truck_automacao.js';
import { comOrganizacao } from '../src/nucleo/db.js';
import { aceitarRegulamentoFoodTruck, infoRegulamento, lerRegulamento, regulamentoPendente, salvarRegulamento } from '../src/servicos/regulamentos.js';
import { ErroAutorizacao, ErroValidacao } from '../src/nucleo/erros.js';
import { criarLicenca, definirModulo } from '../src/plataforma/servico.js';

const app = bancos.app;
const PDF = Buffer.from('%PDF-1.4\n% regulamento sintético\n%%EOF');

describe('regulamentos (PDF enviado pelo gestor)', () => {
  let org: { id: string; admin: { id: string; email: string } };
  let gestor: { organizacaoId: string; usuarioId: string };
  let administracao: { organizacaoId: string; usuarioId: string };
  let foodTruck: { organizacaoId: string; usuarioId: string };

  beforeAll(async () => {
    org = await novaOrganizacao();
    await criarLicenca(bancos.plataforma, { organizacaoId: org.id, tipo: 'especial', modulos: ['cadastro_basico', 'portal_morador'], validaDe: '2020-01-01' });
    await definirModulo(bancos.plataforma, org.id, 'cadastro_basico', true);
    await definirModulo(bancos.plataforma, org.id, 'portal_morador', true);
    gestor = { organizacaoId: org.id, usuarioId: org.admin.id }; // o administrador de teste já é gestor no fixture
    const adm = await novoUsuario('adm');
    await adicionarParticipante(app, gestor, { email: adm.email, papeis: ['administrador'] });
    administracao = { organizacaoId: org.id, usuarioId: adm.id };
    const ft = await novoUsuario('ft');
    await adicionarParticipante(app, gestor, { email: ft.email, papeis: ['food_truck'] });
    foodTruck = { organizacaoId: org.id, usuarioId: ft.id };
  });
  afterAll(fecharBancos);

  it('o gestor envia o PDF e ele fica registrado', async () => {
    await salvarRegulamento(app, gestor, { chave: 'food_truck', arquivoNome: 'regulamento.pdf', arquivo: PDF });
    const info = await infoRegulamento(app, org.id, 'food_truck');
    expect(info?.arquivoNome).toBe('regulamento.pdf');
  });

  it('a administração envia regulamento; a diretoria só consulta', async () => {
    await salvarRegulamento(app, administracao, { chave: 'food_truck', arquivoNome: 'administracao.pdf', arquivo: PDF });
    const dir = await novoUsuario('dir');
    await adicionarParticipante(app, gestor, { email: dir.email, papeis: ['diretoria'] });
    await expect(salvarRegulamento(app, { organizacaoId: org.id, usuarioId: dir.id }, { chave: 'food_truck', arquivoNome: 'x.pdf', arquivo: PDF })).rejects.toBeInstanceOf(ErroAutorizacao);
  });

  it('recusa arquivo que não é PDF e chave desconhecida', async () => {
    await expect(salvarRegulamento(app, gestor, { chave: 'food_truck', arquivoNome: 'x.txt', arquivo: Buffer.from('texto') })).rejects.toBeInstanceOf(ErroValidacao);
    await expect(salvarRegulamento(app, gestor, { chave: 'outra', arquivoNome: 'x.pdf', arquivo: PDF })).rejects.toBeInstanceOf(ErroValidacao);
  });

  it('o food truck lê o regulamento da sua área', async () => {
    const r = await lerRegulamento(app, foodTruck, 'food_truck');
    expect(r?.dados.subarray(0, 5).toString()).toBe('%PDF-');
  });

  it('trocar o PDF exige novo aceite antes de agendar, entrar na fila ou aceitar vaga', async () => {
    const u = foodTruck.usuarioId;
    const pendente = () => regulamentoPendente(app, org.id, u);
    expect(await pendente()).toBeNull(); // sem ficha: o aceite é feito no cadastro
    await salvarFicha(app, org.id, u, { nome: 'Truck', tipoComida: 'doce', descricao: 'Bolo', whatsapp: '19999990000', responsavelNome: 'Maria Silva', cpf: '52998224725', endereco: 'Rua das Flores, 10', placa: 'ABC1D23', tipoVeiculo: 'caminhao', marcaVeiculo: 'Ford', modeloVeiculo: 'Cargo 816', corVeiculo: 'Branco', aceiteRegulamento: true });
    await bancos.dono.query("UPDATE servicos.fichas_food_truck SET situacao_cadastro = 'aprovado' WHERE usuario_id = $1", [u]);
    expect(await pendente()).toBeNull();
    const agendar = (data: string) => agendarFoodTruck(app, org.id, { data, categoria: 'doce', nome: 'Truck', agendadoPor: u });
    const mantida = await agendar('2032-03-01');

    await salvarRegulamento(app, gestor, { chave: 'food_truck', arquivoNome: 'v2.pdf', arquivo: PDF });
    const v2 = await pendente();
    expect(v2).not.toBeNull();
    await expect(agendar('2032-03-10')).rejects.toThrow('nova versão');
    await expect(entrarNaFila(app, org.id, { usuarioId: u, data: '2032-03-10', categoria: 'doce' })).rejects.toThrow('nova versão');
    const agora = new Date();
    const fila = (await comOrganizacao(app, org.id, (c) => c.query(
      `INSERT INTO servicos.fila_espera_food_truck (organizacao_id, data, categoria, usuario_id, protocolo, estado, prazo_em) VALUES ($1,'2032-03-20','doce',$2,'T-REG','convocada',$3) RETURNING id`,
      [org.id, u, new Date(agora.getTime() + 3600000)]))).rows[0].id as string;
    await expect(aceitarConvocacao(app, org.id, fila, u, agora)).rejects.toThrow('nova versão');
    const v = await comOrganizacao(app, org.id, (c) => c.query('SELECT estado FROM servicos.agendamentos_food_truck WHERE id = $1', [mantida]));
    expect(v.rows[0].estado).toBe('agendada');

    // O PDF muda de novo enquanto a pessoa lia a v2: o aceite da v2 é recusado.
    await salvarRegulamento(app, gestor, { chave: 'food_truck', arquivoNome: 'v3.pdf', arquivo: PDF });
    await expect(aceitarRegulamentoFoodTruck(app, foodTruck, v2!)).rejects.toThrow('nova versão');
    await aceitarRegulamentoFoodTruck(app, foodTruck, (await pendente())!);
    expect(await pendente()).toBeNull();
    await agendar('2032-03-10');
    const aud = await bancos.dono.query("SELECT dados FROM auditoria.eventos WHERE organizacao_id = $1 AND acao = 'regulamento_aceito'", [org.id]);
    expect(aud.rows).toHaveLength(1);
    expect(aud.rows[0].dados).toMatchObject({ arquivo: 'v3.pdf' });
    expect(aud.rows[0].dados.sha256).toMatch(/^[0-9a-f]{64}$/);
  });
});
