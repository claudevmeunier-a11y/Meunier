import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { aceitarTodosPreRequisitos, contextoObras, pedidoConfirmado } from './apoio_mudanca.js';
import { bancos, fecharBancos, novaOrganizacao, novoUsuario } from './apoio.js';
import { concluirCadastroCandidato, iniciarCadastroCandidato } from '../src/identidade/cadastro_candidato.js';
import { adicionarParticipante } from '../src/identidade/participacoes.js';
import { criarLicenca, definirModulo } from '../src/plataforma/servico.js';
import { criarUnidade, minhasUnidades, vincularPessoa } from '../src/cadastro/servico.js';
import { anexarDocumentoMudanca, decidirAutorizacaoMudanca, decidirComunicadoSaida, registrarComunicadoSaida } from '../src/servicos/servico.js';

const app = bancos.app;
const amanha = () => new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);
const PDF = Buffer.concat([Buffer.from('%PDF-1.4\n'), Buffer.alloc(40, 0x20)]);

describe('morador: documentos e aprovação da autorização de mudança', () => {
  let org: Awaited<ReturnType<typeof novaOrganizacao>>;
  let protocolo: string;
  let email: string;
  let id: string;

  beforeAll(async () => {
    org = await novaOrganizacao();
    await criarLicenca(bancos.plataforma, { organizacaoId: org.id, tipo: 'especial', modulos: ['portal_morador', 'cadastro_basico'], validaDe: '2020-01-01' });
    await definirModulo(bancos.plataforma, org.id, 'portal_morador', true);
    await definirModulo(bancos.plataforma, org.id, 'cadastro_basico', true);
    const admin = { organizacaoId: org.id, usuarioId: org.admin.id };
    const unidade = await criarUnidade(app, admin, { identificador: 'MOR-1', tipo: 'casa', agrupamento: 'MOR' });
    await aceitarTodosPreRequisitos(org, 'MOR-1');
    // Saída anterior: um morador da unidade sai e o comunicado é validado pela administração.
    const anterior = await novoUsuario('morador-anterior');
    await adicionarParticipante(app, admin, { email: anterior.email, papeis: ['morador'] });
    await vincularPessoa(app, admin, { unidadeId: unidade, email: anterior.email, tipo: 'locatario' });
    const vinculo = (await minhasUnidades(app, { organizacaoId: org.id, usuarioId: anterior.id }))[0].vinculoId;
    await registrarComunicadoSaida(app, { organizacaoId: org.id, usuarioId: anterior.id }, { vinculoId: vinculo, dataSaida: amanha() });
    const idSaida = (await bancos.dono.query('SELECT id FROM servicos.comunicados_saida WHERE organizacao_id = $1', [org.id])).rows[0].id as string;
    await decidirComunicadoSaida(app, admin, idSaida, 'validado');
    email = 'morador.teste@teste.invalid';
    // A pessoa começa como candidata (conta própria) antes do pedido.
    let codigo = '';
    await iniciarCadastroCandidato(app, org.id, email, async (c) => { codigo = c; });
    await concluirCadastroCandidato(app, org.id, { email, codigo, nome: 'Morador Teste', senha: 'senha-de-teste-123' });
    protocolo = await pedidoConfirmado(app, org, { nome: 'Morador Teste', email, unidade: 'MOR-1', dataPrevista: amanha(), condicao: 'morador' });
    id = (await bancos.dono.query('SELECT id FROM servicos.autorizacoes_mudanca WHERE protocolo = $1', [protocolo])).rows[0].id as string;
  });

  afterAll(async () => {
    await fecharBancos();
  });

  it('o pedido aceita a condição morador', async () => {
    const r = await bancos.dono.query('SELECT condicao FROM servicos.autorizacoes_mudanca WHERE id = $1', [id]);
    expect(r.rows[0].condicao).toBe('morador');
  });

  it('sem comprovante de endereço, a aprovação é recusada', async () => {
    await anexarDocumentoMudanca(app, org.id, { protocolo, email, tipo: 'documento_identidade', nome: 'rg.pdf', dados: PDF });
    await expect(decidirAutorizacaoMudanca(app, await contextoObras(org), id, 'aprovada')).rejects.toThrow('comprovante de endereço');
  });

  it('com identidade e comprovante de endereço, a aprovação é aceita sem contrato', async () => {
    await anexarDocumentoMudanca(app, org.id, { protocolo, email, tipo: 'comprovante_endereco', nome: 'conta.pdf', dados: PDF });
    await decidirAutorizacaoMudanca(app, await contextoObras(org), id, 'aprovada');
    const r = await bancos.dono.query('SELECT count(*)::int AS total FROM servicos.decisoes_mudanca WHERE autorizacao_id = $1', [id]);
    expect(r.rows[0].total).toBe(1);
  });

  it('a conta de candidato vira conta de morador na aprovação', async () => {
    const r = await bancos.dono.query(
      `SELECT pp.codigo FROM identidade.usuarios u
         JOIN identidade.participacoes pa ON pa.usuario_id = u.id AND pa.organizacao_id = $1
         JOIN identidade.participacao_papeis pr ON pr.organizacao_id = pa.organizacao_id AND pr.participacao_id = pa.id
         JOIN identidade.papeis pp ON pp.organizacao_id = pr.organizacao_id AND pp.id = pr.papel_id
        WHERE lower(u.email) = lower($2)`,
      [org.id, email],
    );
    const codigos = r.rows.map((l) => l.codigo);
    expect(codigos).toContain('morador');
    expect(codigos).not.toContain('candidato');
  });
});
