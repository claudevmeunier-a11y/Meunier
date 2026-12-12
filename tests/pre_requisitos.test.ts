import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bancos, fecharBancos, novaOrganizacao } from './apoio.js';
import { criarLicenca, definirModulo } from '../src/plataforma/servico.js';
import { criarUnidade } from '../src/cadastro/servico.js';
import { aceitarPreRequisito, pendenciasDoPedido } from '../src/servicos/pre_requisitos.js';
import { anexarDocumentoMudanca, decidirAutorizacaoMudanca } from '../src/servicos/servico.js';
import { ErroValidacao } from '../src/nucleo/erros.js';
import { CPF_TESTE, contextoObras, pedidoConfirmado } from './apoio_mudanca.js';

const app = bancos.app;
const PDF = Buffer.from('%PDF-1.4 teste');
const amanha = () => new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);
const ontem = () => new Date(Date.now() - 86_400_000).toISOString().slice(0, 10);

describe('pré-requisitos da mudança por unidade', () => {
  let org: Awaited<ReturnType<typeof novaOrganizacao>>;
  let admin: { organizacaoId: string; usuarioId: string };

  beforeAll(async () => {
    org = await novaOrganizacao();
    await criarLicenca(bancos.plataforma, { organizacaoId: org.id, tipo: 'especial', modulos: ['portal_morador', 'cadastro_basico'], validaDe: '2020-01-01' });
    await definirModulo(bancos.plataforma, org.id, 'portal_morador', true);
    await definirModulo(bancos.plataforma, org.id, 'cadastro_basico', true);
    admin = { organizacaoId: org.id, usuarioId: org.admin.id };
    await criarUnidade(app, admin, { identificador: 'PR-1', tipo: 'casa', agrupamento: 'PR' });
  });

  afterAll(async () => {
    await fecharBancos();
  });

  it('começa com todos os pré-requisitos pendentes', async () => {
    const r = await pendenciasDoPedido(app, admin, 'PR-1');
    expect(r.pendentes.map((p) => p.codigo).sort()).toEqual(['documento_posse', 'interfone', 'jardinagem', 'limpeza_lote', 'limpeza_rua', 'sentinel']);
  });

  it('recusa item inválido e data futura', async () => {
    const id = (await bancos.dono.query("SELECT id FROM cadastro.unidades WHERE identificador = 'PR-1'")).rows[0].id as string;
    await expect(aceitarPreRequisito(app, admin, id, 'inventado', ontem())).rejects.toBeInstanceOf(ErroValidacao);
    await expect(aceitarPreRequisito(app, admin, id, 'documento_posse', amanha())).rejects.toBeInstanceOf(ErroValidacao);
  });

  it('a administração aceita cada item com a data de realização', async () => {
    const id = (await bancos.dono.query("SELECT id FROM cadastro.unidades WHERE identificador = 'PR-1'")).rows[0].id as string;
    await aceitarPreRequisito(app, admin, id, 'documento_posse', ontem());
    const r = await pendenciasDoPedido(app, admin, 'PR-1');
    expect(r.pendentes.map((p) => p.codigo)).not.toContain('documento_posse');
    expect(r.pendentes).toHaveLength(5);
  });

  it('o cadastro na portaria (sentinel) é aceito só pela administração', async () => {
    const id = (await bancos.dono.query("SELECT id FROM cadastro.unidades WHERE identificador = 'PR-1'")).rows[0].id as string;
    const obras = await contextoObras(org);
    await expect(aceitarPreRequisito(app, obras, id, 'sentinel', ontem())).rejects.toBeInstanceOf(Error);
    await aceitarPreRequisito(app, admin, id, 'sentinel', ontem());
    const r = await pendenciasDoPedido(app, admin, 'PR-1');
    expect(r.pendentes.map((p) => p.codigo)).not.toContain('sentinel');
  });

  it('a aprovação da mudança é bloqueada enquanto houver pré-requisito pendente', async () => {
    const protocolo = await pedidoConfirmado(app, org, { nome: 'Pré Requisito', email: 'prereq@teste.invalid', unidade: 'PR-1', dataPrevista: amanha(), condicao: 'inquilino' });
    const pedido = (await bancos.dono.query('SELECT id, email FROM servicos.autorizacoes_mudanca WHERE protocolo = $1', [protocolo])).rows[0];
    await bancos.dono.query('UPDATE servicos.autorizacoes_mudanca SET saida_anterior_validada = true WHERE id = $1', [pedido.id]);
    await anexarDocumentoMudanca(app, org.id, { protocolo, email: pedido.email, tipo: 'documento_identidade', nome: 'rg.pdf', dados: PDF });
    await anexarDocumentoMudanca(app, org.id, { protocolo, email: pedido.email, tipo: 'contrato_aluguel', nome: 'aluguel.pdf', dados: PDF });
    const erro = await decidirAutorizacaoMudanca(app, await contextoObras(org), pedido.id, 'aprovada').catch((e: Error) => e);
    expect(String(erro)).toMatch(/pré-requisitos/);
    expect(CPF_TESTE).toBeTruthy();
  });
});
