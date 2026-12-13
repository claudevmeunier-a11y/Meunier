import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bancos, fecharBancos, novaOrganizacao, novoUsuario } from './apoio.js';
import { adicionarParticipante } from '../src/identidade/participacoes.js';
import { infoRegulamento, lerRegulamento, salvarRegulamento } from '../src/servicos/regulamentos.js';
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
});
