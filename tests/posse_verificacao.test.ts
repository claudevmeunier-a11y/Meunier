import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { pedidoConfirmado } from './apoio_mudanca.js';
import { bancos, fecharBancos, novaOrganizacao, novoUsuario } from './apoio.js';
import { adicionarParticipante } from '../src/identidade/participacoes.js';
import { criarLicenca, definirModulo } from '../src/plataforma/servico.js';
import { criarUnidade } from '../src/cadastro/servico.js';
import { pedidosParaVerificarPosse, verificarPosse } from '../src/servicos/posse.js';
import { ErroAutorizacao, ErroValidacao } from '../src/nucleo/erros.js';

const app = bancos.app;
const amanha = () => new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);

describe('administradora: verificação do documento de posse ou de aluguel', () => {
  let org: Awaited<ReturnType<typeof novaOrganizacao>>;
  let adm: { organizacaoId: string; usuarioId: string };
  let obras: { organizacaoId: string; usuarioId: string };
  let idPedido: string;
  let idPedido2: string;

  beforeAll(async () => {
    org = await novaOrganizacao();
    await criarLicenca(bancos.plataforma, { organizacaoId: org.id, tipo: 'especial', modulos: ['portal_morador', 'cadastro_basico'], validaDe: '2020-01-01' });
    await definirModulo(bancos.plataforma, org.id, 'portal_morador', true);
    await definirModulo(bancos.plataforma, org.id, 'cadastro_basico', true);
    const dono = { organizacaoId: org.id, usuarioId: org.admin.id };
    await criarUnidade(app, dono, { identificador: 'POS-1', tipo: 'casa', agrupamento: 'POS' });
    await criarUnidade(app, dono, { identificador: 'POS-2', tipo: 'casa', agrupamento: 'POS' });

    const administradora = await novoUsuario('adm-posse');
    await adicionarParticipante(app, dono, { email: administradora.email, papeis: ['administradora'] });
    adm = { organizacaoId: org.id, usuarioId: administradora.id };

    const setor = await novoUsuario('obras-posse');
    await adicionarParticipante(app, dono, { email: setor.email, papeis: ['obras'] });
    obras = { organizacaoId: org.id, usuarioId: setor.id };

    const p1 = await pedidoConfirmado(app, org, { nome: 'Posse Um', email: 'posse1@teste.invalid', unidade: 'POS-1', dataPrevista: amanha(), condicao: 'inquilino' });
    const p2 = await pedidoConfirmado(app, org, { nome: 'Posse Dois', email: 'posse2@teste.invalid', unidade: 'POS-2', dataPrevista: amanha(), condicao: 'proprietario' });
    idPedido = (await bancos.dono.query('SELECT id FROM servicos.autorizacoes_mudanca WHERE protocolo = $1', [p1])).rows[0].id;
    idPedido2 = (await bancos.dono.query('SELECT id FROM servicos.autorizacoes_mudanca WHERE protocolo = $1', [p2])).rows[0].id;
  });

  afterAll(async () => {
    await fecharBancos();
  });

  it('lista os pedidos abertos de proprietário ou inquilino', async () => {
    const lista = await pedidosParaVerificarPosse(app, adm);
    expect(lista.map((l) => l.id)).toEqual(expect.arrayContaining([idPedido, idPedido2]));
  });

  it('setor de obras não verifica posse', async () => {
    await expect(verificarPosse(app, obras, { autorizacaoId: idPedido, decisao: 'aceita' })).rejects.toBeInstanceOf(ErroAutorizacao);
  });

  it('reprovação sem motivo é recusada', async () => {
    await expect(verificarPosse(app, adm, { autorizacaoId: idPedido, decisao: 'reprovada', motivo: '  ' })).rejects.toBeInstanceOf(ErroValidacao);
  });

  it('aceita a posse e grava a verificação', async () => {
    await verificarPosse(app, adm, { autorizacaoId: idPedido, decisao: 'aceita', observacao: 'Contrato conferido' });
    const r = await bancos.dono.query('SELECT decisao, observacao FROM servicos.verificacoes_posse WHERE autorizacao_id = $1', [idPedido]);
    expect(r.rows[0]).toEqual({ decisao: 'aceita', observacao: 'Contrato conferido' });
  });

  it('reprova com motivo, mesmo sem e-mail configurado, e a última decisão vale', async () => {
    await verificarPosse(app, adm, { autorizacaoId: idPedido2, decisao: 'reprovada', motivo: 'Contrato sem assinatura' });
    const lista = await pedidosParaVerificarPosse(app, adm);
    expect(lista.find((l) => l.id === idPedido2)?.ultima_decisao).toBe('reprovada');
  });

  it('não altera o estado do pedido (a aprovação continua com o Setor de Obras)', async () => {
    const r = await bancos.dono.query('SELECT estado FROM servicos.autorizacoes_mudanca WHERE id = $1', [idPedido]);
    expect(r.rows[0].estado).toBe('aberta');
  });
});
